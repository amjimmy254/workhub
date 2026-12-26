const crypto = require("crypto");
const rateLimit = require("express-rate-limit");

const campaignTypes = new Set(["social_content","website_testing","app_testing","market_research","digital_research","other"]);
const statuses = new Set(["received","reviewing","quoted","approved","declined"]);

async function ensureAdvertiserSchema(pool) {
  // Isolate advertiser reward funding from the general WORKHUB task pool.
  await pool.query("ALTER TABLE business_funds ADD COLUMN IF NOT EXISTS funding_scope text NOT NULL DEFAULT 'general' CHECK(funding_scope IN ('general','campaign_only'))");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS advertiser_campaign_requests (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      request_reference text NOT NULL UNIQUE,
      business_name text NOT NULL,
      contact_name text NOT NULL,
      contact_email text NOT NULL,
      contact_phone text,
      business_website text,
      campaign_type text NOT NULL CHECK (campaign_type IN ('social_content','website_testing','app_testing','market_research','digital_research','other')),
      campaign_objective text NOT NULL,
      target_audience text NOT NULL,
      campaign_brief text NOT NULL,
      proposed_budget_kes bigint NOT NULL CHECK (proposed_budget_kes >= 1000),
      target_start_date date,
      status text NOT NULL DEFAULT 'received' CHECK (status IN ('received','reviewing','quoted','approved','declined')),
      admin_notes text,
      consented_at timestamptz NOT NULL DEFAULT now(),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("ALTER TABLE advertiser_campaign_requests ADD COLUMN IF NOT EXISTS member_id uuid REFERENCES members(id) ON DELETE SET NULL");
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_campaign_requests_member_created_idx ON advertiser_campaign_requests(member_id,created_at DESC)");
  await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS advertiser_campaign_requests_one_per_member_idx ON advertiser_campaign_requests(member_id) WHERE member_id IS NOT NULL");
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_campaign_requests_status_created_idx ON advertiser_campaign_requests(status,created_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_campaign_requests_email_created_idx ON advertiser_campaign_requests(lower(contact_email),created_at DESC)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS advertiser_campaign_payments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      request_id uuid NOT NULL REFERENCES advertiser_campaign_requests(id) ON DELETE RESTRICT,
      request_reference text NOT NULL,
      business_name text NOT NULL,
      external_reference text NOT NULL UNIQUE,
      total_amount_kes bigint NOT NULL CHECK (total_amount_kes > 0),
      reward_budget_kes bigint NOT NULL CHECK (reward_budget_kes > 0),
      workhub_fee_kes bigint NOT NULL CHECK (workhub_fee_kes >= 0),
      status text NOT NULL DEFAULT 'creating' CHECK (status IN ('creating','awaiting_payment','link_failed','funded','failed','reversed')),
      provider_link_id text UNIQUE,
      provider_link_url text,
      provider_transaction_id text UNIQUE,
      business_fund_id uuid REFERENCES business_funds(id) ON DELETE RESTRICT,
      created_by uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      paid_at timestamptz,
      reconciliation_note text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK (total_amount_kes = reward_budget_kes + workhub_fee_kes)
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_campaign_payments_request_created_idx ON advertiser_campaign_payments(request_id,created_at DESC)");
  await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS advertiser_campaign_payments_one_open_idx ON advertiser_campaign_payments(request_id) WHERE status IN ('creating','awaiting_payment','funded')");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS advertiser_campaigns (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      campaign_reference text NOT NULL UNIQUE,
      payment_id uuid NOT NULL UNIQUE REFERENCES advertiser_campaign_payments(id) ON DELETE RESTRICT,
      request_id uuid NOT NULL REFERENCES advertiser_campaign_requests(id) ON DELETE RESTRICT,
      funding_id uuid NOT NULL REFERENCES business_funds(id) ON DELETE RESTRICT,
      campaign_name text NOT NULL,
      campaign_model text NOT NULL CHECK(campaign_model IN ('CPA','CPL','CPI','CPE','survey','other')),
      conversion_event text NOT NULL,
      target_countries text[] NOT NULL,
      audience_rules text NOT NULL,
      placement_scope text NOT NULL CHECK(placement_scope IN ('members','publishers','both')),
      traffic_policy text NOT NULL CHECK(traffic_policy IN ('non_incentivized','incentivized','both')),
      traffic_permission_reference text,
      campaign_terms text NOT NULL,
      reward_per_conversion_kes bigint NOT NULL CHECK(reward_per_conversion_kes > 0),
      max_conversions integer NOT NULL CHECK(max_conversions > 0),
      budget_kes bigint NOT NULL CHECK(budget_kes > 0),
      start_date date,
      end_date date,
      status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','reviewing','approved','rejected')),
      admin_notes text,
      created_by uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      approved_by uuid REFERENCES members(id) ON DELETE RESTRICT,
      approved_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK(reward_per_conversion_kes::numeric * max_conversions <= budget_kes),
      CHECK(end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
      CHECK(traffic_policy = 'non_incentivized' OR length(coalesce(traffic_permission_reference,'')) >= 6)
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_campaigns_status_created_idx ON advertiser_campaigns(status,created_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_campaigns_request_idx ON advertiser_campaigns(request_id,created_at DESC)");
  await pool.query("CREATE TABLE IF NOT EXISTS advertiser_campaign_traffic_permissions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), campaign_id uuid NOT NULL UNIQUE REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT, provider_name text, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','revoked')), evidence_type text, evidence_reference text, review_note text, reviewed_by uuid REFERENCES members(id) ON DELETE RESTRICT, reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(status <> 'approved' OR (length(coalesce(provider_name,'')) >= 2 AND evidence_type IS NOT NULL AND length(coalesce(evidence_reference,'')) >= 6 AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)))");
  await pool.query("CREATE INDEX IF NOT EXISTS advertiser_campaign_traffic_permissions_status_idx ON advertiser_campaign_traffic_permissions(status,updated_at DESC)");
  // Backfill existing advertiser-linked funds; this labels records but changes no balances.
  await pool.query("UPDATE business_funds bf SET funding_scope='campaign_only' FROM advertiser_campaign_payments p WHERE p.business_fund_id=bf.id AND bf.funding_scope<>'campaign_only'");
}

function registerAdvertisers(app, deps) {
  const {pool,admin,auth,partnerAuth=auth,json} = deps;
  const submitLimit = rateLimit({windowMs:60*60*1000,limit:5,standardHeaders:true,legacyHeaders:false,message:{error:"Too many campaign requests. Please try again later."}});
  app.post("/api/advertiser/campaign-requests",submitLimit,partnerAuth,async(req,res)=>{
    try {
      const origin=req.get("origin");
      if(origin) {
        let parsed;
        try { parsed=new URL(origin); } catch { return json(res,{error:"Request origin could not be verified."},403); }
        if(parsed.host!==req.get("host") || parsed.protocol!=="https:") return json(res,{error:"Request origin could not be verified."},403);
      }
      if(!req.user?.id||!req.user?.email)return json(res,{error:"Sign in with a verified WORKHUB account before submitting an advertiser request."},401);
      const b=req.body||{};
      // Quietly accept bot submissions into a non-actionable response; never create a campaign.
      if(String(b.faxNumber||"").trim()) return json(res,{message:"Thank you. Your enquiry has been received for review."},202);
      const businessName=String(b.businessName||"").trim().replace(/\s+/g," ");
      const contactName=String(b.contactName||"").trim().replace(/\s+/g," ");
      const email=String(b.email||"").trim().toLowerCase();
      const phone=String(b.phone||"").trim();
      const website=String(b.businessWebsite||"").trim();
      const type=String(b.campaignType||"").trim();
      const objective=String(b.objective||"").trim();
      const audience=String(b.audience||"").trim();
      const brief=String(b.brief||"").trim();
      const budget=Number(b.budgetKes);
      const start=String(b.startDate||"").trim();
      const consent=b.consent===true || b.consent==="true";
      if(businessName.length<2||businessName.length>140||contactName.length<2||contactName.length>120) return json(res,{error:"Enter your business name and contact person's name."},400);
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254) return json(res,{error:"Enter a valid business contact email."},400);
      if(email!==String(req.user.email).trim().toLowerCase())return json(res,{error:"The campaign contact email must match your signed-in WORKHUB account email."},403);
      if(phone && !/^\+?[0-9 ()-]{8,22}$/.test(phone)) return json(res,{error:"Enter a valid contact phone number or leave it blank."},400);
      if(website) { try { const u=new URL(website); if(u.protocol!=="https:"||!u.hostname.includes(".")) throw Error(); } catch { return json(res,{error:"Business website must be a valid HTTPS address."},400); } }
      if(!campaignTypes.has(type)) return json(res,{error:"Choose a campaign type."},400);
      if(objective.length<10||objective.length>500||audience.length<5||audience.length>300||brief.length<80||brief.length>5000) return json(res,{error:"Please provide a clear objective, target audience and campaign brief of at least 80 characters."},400);
      if(!Number.isSafeInteger(budget)||budget<1000||budget>10000000) return json(res,{error:"Enter a proposed budget between KSh 1,000 and KSh 10,000,000."},400);
      if(start && (!/^\d{4}-\d{2}-\d{2}$/.test(start) || Number.isNaN(Date.parse(start+"T00:00:00Z")) || new Date(start+"T00:00:00Z").toISOString().slice(0,10)!==start)) return json(res,{error:"Enter a valid proposed start date."},400);
      if(!consent) return json(res,{error:"Please confirm that WORKHUB may contact you about this campaign request."},400);
      const duplicate=await pool.query("SELECT 1 FROM advertiser_campaign_requests WHERE member_id=$1 OR (lower(contact_email)=lower($2) AND created_at>now()-interval '24 hours') LIMIT 1",[req.user.id,email]);
      if(duplicate.rowCount)return json(res,{error:"An advertiser request already exists for this account or this email was used in a request during the last 24 hours."},409);
      const reference="WH-AD-"+crypto.randomBytes(5).toString("hex").toUpperCase();
      await pool.query(
        "INSERT INTO advertiser_campaign_requests(member_id,request_reference,business_name,contact_name,contact_email,contact_phone,business_website,campaign_type,campaign_objective,target_audience,campaign_brief,proposed_budget_kes,target_start_date) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)",
        [req.user.id,reference,businessName,contactName,email,phone||null,website||null,type,objective,audience,brief,budget,start||null]
      );
      return json(res,{message:"Your campaign request has been linked to your WORKHUB account. WORKHUB will review the brief and contact you about feasibility, pricing and next steps. No payment has been taken and no campaign is live.",reference},201);
    } catch(e) {
      console.error("WORKHUB_ADVERTISER_REQUEST_FAILED",{code:e?.code||"UNKNOWN"});
      return json(res,{error:"We could not receive your campaign request right now. Please try again later."},503);
    }
  });


  app.post("/api/my/advertiser-request/link",partnerAuth,async(req,res)=>{
    try {
      const email=String(req.user?.email||"").trim().toLowerCase();
      if(!email)return json(res,{error:"A verified email is required to link your advertiser request."},403);
      const linked=await pool.query(
        "UPDATE advertiser_campaign_requests SET member_id=$1,updated_at=now() WHERE id=(SELECT id FROM advertiser_campaign_requests WHERE lower(contact_email)=lower($2) AND member_id IS NULL ORDER BY created_at DESC LIMIT 1) AND NOT EXISTS (SELECT 1 FROM advertiser_campaign_requests WHERE member_id=$1) RETURNING request_reference,status,created_at,updated_at",
        [req.user.id,email]
      );
      if(linked.rowCount)return json(res,{request:linked.rows[0],message:"Your advertiser request is now linked to your verified WORKHUB account."});
      const existing=await pool.query("SELECT request_reference,status,created_at,updated_at FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);
      if(existing.rowCount)return json(res,{request:existing.rows[0],message:"Your advertiser request is already linked to this account."});
      return json(res,{error:"No unlinked advertiser request matches your verified account email."},404);
    } catch(e) {
      if(e?.code==="23505"){
        try {
          const existing=await pool.query("SELECT request_reference,status,created_at,updated_at FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);
          if(existing.rowCount)return json(res,{request:existing.rows[0],message:"Your advertiser request is already linked to this account."});
        } catch {}
      }
      console.error("WORKHUB_ADVERTISER_LINK_FAILED",{code:e?.code||"UNKNOWN"});
      return json(res,{error:"Your advertiser request could not be linked right now."},503);
    }
  });
  app.get("/api/my/advertiser-request",partnerAuth,async(req,res)=>{
    try {
      const r=await pool.query("SELECT request_reference,status,created_at,updated_at FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);
      return json(res,{request:r.rows[0]||null});
    } catch(e) { return json(res,{error:"Advertiser request status is temporarily unavailable."},503); }
  });

  // Advertiser collections use the existing PalPluss merchant account and its default channel.
  // The production switch remains off until business KYC and collection-channel approval are confirmed.
  app.get("/api/admin/advertiser/payments",auth,admin,async(req,res)=>{
    try {
      const r=await pool.query("SELECT id,request_id,request_reference,business_name,external_reference,total_amount_kes,reward_budget_kes,workhub_fee_kes,status,provider_link_url,provider_transaction_id,business_fund_id,paid_at,reconciliation_note,created_at FROM advertiser_campaign_payments ORDER BY created_at DESC LIMIT 200");
      return json(res,{payments:r.rows,collectionsEnabled:process.env.WORKHUB_ADVERTISER_COLLECTIONS_ENABLED==="true"&&process.env.PALPLUSS_BUSINESS_KYC_APPROVED==="true"&&process.env.PALPLUSS_COLLECTION_CHANNEL_APPROVED==="true"&&process.env.PALPLUSS_SIGNING_DOMAIN_CONFIRMED==="true"&&process.env.PALPLUSS_ADVERTISER_COLLECTIONS_APPROVED==="true"});
    } catch(e) { return json(res,{error:"Advertiser payment records are temporarily unavailable."},503); }
  });

  app.post("/api/admin/advertiser/campaign-requests/:id/payment-link",auth,admin,async(req,res)=>{
    let paymentId=null;
    try {
      if(process.env.WORKHUB_ADVERTISER_COLLECTIONS_ENABLED!=="true" ||
         process.env.PALPLUSS_BUSINESS_KYC_APPROVED!=="true" ||
         process.env.PALPLUSS_COLLECTION_CHANNEL_APPROVED!=="true" ||
         process.env.PALPLUSS_SIGNING_DOMAIN_CONFIRMED!=="true" ||
         process.env.PALPLUSS_ADVERTISER_COLLECTIONS_APPROVED!=="true") {
        return json(res,{error:"Advertiser collections are locked. Confirm PalPluss business KYC, the existing collection channel, signing domain and written permission for advertiser collections, then enable the production collection switches."},423);
      }
      const key=String(process.env.PALPLUSS_API_KEY||"").trim();
      const secret=String(process.env.PALPLUSS_WEBHOOK_SECRET||"").trim();
      const publicUrl=String(process.env.WORKHUB_PUBLIC_URL||"").trim();
      if(!key.startsWith("pp_live_")||!secret.startsWith("whsec_")) return json(res,{error:"A live PalPluss key and signed webhook secret are required."},503);
      let callback;
      try { const base=new URL(publicUrl); if(base.protocol!=="https:"||base.hostname!=="workhub.co.ke") throw Error(); callback=new URL("/api/palpluss/webhook",base).toString(); }
      catch { return json(res,{error:"WORKHUB_PUBLIC_URL must be the verified HTTPS WORKHUB domain."},503); }

      const total=Number(req.body.totalAmountKes),reward=Number(req.body.rewardBudgetKes),fee=Number(req.body.workhubFeeKes);
      if(!Number.isSafeInteger(total)||!Number.isSafeInteger(reward)||!Number.isSafeInteger(fee)||total<1||reward<1||fee<0||total!==reward+fee||total>10000000) {
        return json(res,{error:"Enter whole-KSh amounts where total equals the member reward budget plus WORKHUB fee."},400);
      }
      const request=(await pool.query("SELECT * FROM advertiser_campaign_requests WHERE id=$1",[req.params.id])).rows[0];
      if(!request) return json(res,{error:"Advertiser enquiry not found."},404);
      if(request.status!=="approved") return json(res,{error:"Approve the agreed campaign scope and price before creating its payment link."},409);
      const externalReference="WHAD-"+crypto.randomBytes(10).toString("hex").toUpperCase();
      const inserted=await pool.query(
        "INSERT INTO advertiser_campaign_payments(request_id,request_reference,business_name,external_reference,total_amount_kes,reward_budget_kes,workhub_fee_kes,status,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,'creating',$8) RETURNING id",
        [request.id,request.request_reference,request.business_name,externalReference,total,reward,fee,req.user.id]
      );
      paymentId=inserted.rows[0].id;
      const base=(process.env.PALPLUSS_API_BASE_URL||"https://api.palpluss.com/v1").replace(/\/$/,"");
      const headers={Authorization:"Basic "+Buffer.from(key+":").toString("base64"),"Content-Type":"application/json",Accept:"application/json"};
      const keyCheck=await fetch(base+"/api-key",{headers,cache:"no-store",signal:AbortSignal.timeout(12000)});
      const keyBody=await keyCheck.json().catch(()=>({}));
      if(!keyCheck.ok||keyBody.success!==true||keyBody.data?.livemode!==true||keyBody.data?.mode!=="live") throw Error("PalPluss did not confirm that the existing API key is live.");
      const response=await fetch(base+"/payment-links",{method:"POST",headers,body:JSON.stringify({
        amount:total,external_reference:externalReference,customer_name:request.business_name,expiry:"168h",callbackUrl:callback
      }),cache:"no-store",signal:AbortSignal.timeout(20000)});
      const body=await response.json().catch(()=>({}));
      if(!response.ok||body.success!==true||!body.data?.id||!/^https:\/\//i.test(String(body.data?.url||""))) {
        const message=String(body?.error?.message||"PalPluss did not create the payment link.");
        await pool.query("UPDATE advertiser_campaign_payments SET status='link_failed',reconciliation_note=$1,updated_at=now() WHERE id=$2",[message.slice(0,500),paymentId]);
        return json(res,{error:message},502);
      }
      await pool.query("UPDATE advertiser_campaign_payments SET status='awaiting_payment',provider_link_id=$1,provider_link_url=$2,updated_at=now() WHERE id=$3",[String(body.data.id),String(body.data.url),paymentId]);
      await pool.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'advertiser_payment_link_created','advertiser_campaign_payment',$2,$3::jsonb)",[req.user.id,paymentId,JSON.stringify({requestReference:request.request_reference,externalReference,totalAmountKes:total,rewardBudgetKes:reward,workhubFeeKes:fee,provider:"PalPluss existing account/default channel"})]);
      return json(res,{message:"Payment link created on the existing PalPluss account. No payment has been taken.",payment:{id:paymentId,externalReference,totalAmountKes:total,rewardBudgetKes:reward,workhubFeeKes:fee,status:"awaiting_payment",url:body.data.url}},201);
    } catch(e) {
      if(paymentId) await pool.query("UPDATE advertiser_campaign_payments SET status='link_failed',reconciliation_note=$1,updated_at=now() WHERE id=$2 AND status='creating'",[String(e.message||"Payment link creation failed.").slice(0,500),paymentId]).catch(()=>{});
      console.error("WORKHUB_ADVERTISER_PAYMENT_LINK_FAILED",{name:e?.name||"Error"});
      return json(res,{error:e.message||"Payment link could not be created."},502);
    }
  });


  // Campaign drafts can only be created from an approved request with a provider-confirmed funded invoice.
  app.post("/api/admin/advertiser/campaigns",auth,admin,async(req,res)=>{
    try {
      const b=req.body||{},paymentId=String(b.paymentId||"").trim();
      const name=String(b.campaignName||"").trim(),model=String(b.campaignModel||"").trim();
      const event=String(b.conversionEvent||"").trim(),audience=String(b.audienceRules||"").trim();
      const placement=String(b.placementScope||"").trim(),traffic=String(b.trafficPolicy||"").trim();
      const permission=String(b.trafficPermissionReference||"").trim(),terms=String(b.campaignTerms||"").trim();
      const reward=Number(b.rewardPerConversionKes),cap=Number(b.maxConversions);
      const countries=Array.isArray(b.targetCountries)?b.targetCountries.map(x=>String(x).trim().toUpperCase()).filter(Boolean):String(b.targetCountries||"").split(",").map(x=>x.trim().toUpperCase()).filter(Boolean);
      const start=String(b.startDate||"").trim(),end=String(b.endDate||"").trim();
      const validDate=s=>!s||(/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s);
      if(!/^[0-9a-f-]{36}$/i.test(paymentId))return json(res,{error:"Select a valid funded advertiser invoice."},400);
      if(name.length<4||name.length>140||!["CPA","CPL","CPI","CPE","survey","other"].includes(model)||event.length<10||event.length>500)return json(res,{error:"Enter a campaign name, valid pricing model and clear conversion event."},400);
      if(!countries.length||countries.length>30||countries.some(x=>!/^[A-Z]{2}$/.test(x)))return json(res,{error:"Enter target countries as two-letter country codes, for example KE, UG or TZ."},400);
      if(audience.length<10||audience.length>1500||!["members","publishers","both"].includes(placement)||!["non_incentivized","incentivized","both"].includes(traffic)||terms.length<80||terms.length>5000)return json(res,{error:"Complete the audience, placement, traffic policy and campaign terms."},400);
      if(traffic!=="non_incentivized"&&permission.length<6)return json(res,{error:"Incentivized traffic requires a written advertiser/provider permission reference."},400);
      if(!Number.isSafeInteger(reward)||reward<1||!Number.isSafeInteger(cap)||cap<1||cap>1000000)return json(res,{error:"Enter a valid KSh reward and conversion cap."},400);
      if(!validDate(start)||!validDate(end)||(start&&end&&end<start))return json(res,{error:"Enter valid campaign dates; the end date must not precede the start date."},400);
      const payment=(await pool.query("SELECT p.*,r.status AS request_status,bf.funding_scope,bf.external_reference AS fund_external_reference,bf.gross_amount AS fund_gross_amount FROM advertiser_campaign_payments p JOIN advertiser_campaign_requests r ON r.id=p.request_id JOIN business_funds bf ON bf.id=p.business_fund_id AND bf.funding_scope='campaign_only' AND bf.external_reference=('WHADFUNDS-' || p.external_reference) AND bf.gross_amount=p.reward_budget_kes WHERE p.id=$1",[paymentId])).rows[0];
      if(!payment||payment.status!=="funded"||!payment.business_fund_id||payment.funding_scope!=="campaign_only")return json(res,{error:"A provider-confirmed funded invoice with a matching campaign-only reward fund is required before campaign setup."},409);
      if(payment.request_status!=="approved")return json(res,{error:"The advertiser request must be approved before campaign setup."},409);
      const budget=Number(payment.reward_budget_kes);
      if(!Number.isSafeInteger(budget)||reward*cap>budget)return json(res,{error:"The maximum conversion rewards cannot exceed the funded member reward budget."},400);
      const reference="WH-CMP-"+crypto.randomBytes(5).toString("hex").toUpperCase();
      const result=await pool.query("INSERT INTO advertiser_campaigns(campaign_reference,payment_id,request_id,funding_id,campaign_name,campaign_model,conversion_event,target_countries,audience_rules,placement_scope,traffic_policy,traffic_permission_reference,campaign_terms,reward_per_conversion_kes,max_conversions,budget_kes,start_date,end_date,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8::text[],$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id,campaign_reference,status,budget_kes",[reference,payment.id,payment.request_id,payment.business_fund_id,name,model,event,countries,audience,placement,traffic,permission||null,terms,reward,cap,budget,start||null,end||null,req.user.id]);
      await pool.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'advertiser_campaign_draft_created','advertiser_campaign',$2,$3::jsonb)",[req.user.id,result.rows[0].id,JSON.stringify({campaignReference:reference,paymentId:payment.id,fundingId:payment.business_fund_id,budgetKes:budget,trafficPolicy:traffic,trafficPermissionReference:permission||null})]);
      return json(res,{message:"Campaign draft created against a provider-confirmed funded invoice. It is not approved for traffic and no funds have been reserved or paid out.",campaign:result.rows[0]},201);
    } catch(e) {
      if(e.code==="23505")return json(res,{error:"A campaign has already been created for this funded invoice."},409);
      console.error("WORKHUB_ADVERTISER_CAMPAIGN_CREATE_FAILED",{code:e?.code||"UNKNOWN"});
      return json(res,{error:"Campaign draft could not be created."},503);
    }
  });


  // Advertisers may prepare a campaign brief only against their own approved request
  // and provider-confirmed funded campaign-only invoice. Initial self-service is
  // non-incentivized publisher traffic; incentivized/member traffic requires separate
  // written permission evidence and admin review.
  app.post("/api/my/advertiser-campaigns",partnerAuth,async(req,res)=>{
    try{
      const b=req.body||{},paymentId=String(b.paymentId||"").trim();
      const name=String(b.campaignName||"").trim(),model=String(b.campaignModel||"").trim();
      const event=String(b.conversionEvent||"").trim(),audience=String(b.audienceRules||"").trim();
      const terms=String(b.campaignTerms||"").trim();
      const reward=Number(b.rewardPerConversionKes),cap=Number(b.maxConversions);
      const countries=Array.isArray(b.targetCountries)?b.targetCountries.map(x=>String(x).trim().toUpperCase()).filter(Boolean):String(b.targetCountries||"").split(",").map(x=>x.trim().toUpperCase()).filter(Boolean);
      const start=String(b.startDate||"").trim(),end=String(b.endDate||"").trim();
      const validDate=v=>!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v);
      if(!/^[0-9a-f-]{36}$/i.test(paymentId))return json(res,{error:"Select a valid funded advertiser invoice."},400);
      if(name.length<4||name.length>140||!["CPA","CPL","CPI","CPE","survey","other"].includes(model)||event.length<10||event.length>500)return json(res,{error:"Enter a campaign name, valid pricing model and clear conversion event."},400);
      if(!countries.length||countries.length>30||countries.some(x=>!/^[A-Z]{2}$/.test(x)))return json(res,{error:"Enter target countries as two-letter country codes, for example KE, UG or TZ."},400);
      if(audience.length<10||audience.length>1500||terms.length<80||terms.length>5000)return json(res,{error:"Complete the audience rules and campaign terms (at least 80 characters)."},400);
      if(!Number.isSafeInteger(reward)||reward<1||!Number.isSafeInteger(cap)||cap<1||cap>1000000)return json(res,{error:"Enter a valid KSh reward and conversion cap."},400);
      if(!validDate(start)||!validDate(end)||(start&&end&&end<start))return json(res,{error:"Enter valid campaign dates; the end date must not precede the start date."},400);
      const payment=(await pool.query("SELECT p.*,r.status AS request_status,r.member_id,bf.funding_scope,bf.external_reference AS fund_external_reference,bf.gross_amount AS fund_gross_amount FROM advertiser_campaign_payments p JOIN advertiser_campaign_requests r ON r.id=p.request_id JOIN business_funds bf ON bf.id=p.business_fund_id AND bf.funding_scope='campaign_only' AND bf.external_reference=('WHADFUNDS-' || p.external_reference) AND bf.gross_amount=p.reward_budget_kes WHERE p.id=$1 AND r.member_id=$2",[paymentId,req.user.id])).rows[0];
      if(!payment||payment.status!=="funded"||!payment.business_fund_id||payment.funding_scope!=="campaign_only")return json(res,{error:"A provider-confirmed funded invoice linked to your account and its campaign-only reward fund is required."},409);
      if(payment.request_status!=="approved")return json(res,{error:"Your advertiser request must be approved before campaign setup."},409);
      const budget=Number(payment.reward_budget_kes);
      if(!Number.isSafeInteger(budget)||reward*cap>budget)return json(res,{error:"The maximum conversion rewards cannot exceed your funded campaign reward budget."},400);
      const reference="WH-CMP-"+crypto.randomBytes(5).toString("hex").toUpperCase();
      const result=await pool.query("INSERT INTO advertiser_campaigns(campaign_reference,payment_id,request_id,funding_id,campaign_name,campaign_model,conversion_event,target_countries,audience_rules,placement_scope,traffic_policy,traffic_permission_reference,campaign_terms,reward_per_conversion_kes,max_conversions,budget_kes,start_date,end_date,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8::text[],$9,'publishers','non_incentivized',NULL,$10,$11,$12,$13,$14,$15,$16) RETURNING id,campaign_reference,status,budget_kes",[reference,payment.id,payment.request_id,payment.business_fund_id,name,model,event,countries,audience,terms,reward,cap,budget,start||null,end||null,req.user.id]);
      await pool.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'advertiser_campaign_draft_submitted','advertiser_campaign',$2,$3::jsonb)",[req.user.id,result.rows[0].id,JSON.stringify({campaignReference:reference,paymentId:payment.id,fundingId:payment.business_fund_id,budgetKes:budget,placementScope:"publishers",trafficPolicy:"non_incentivized"})]);
      return json(res,{message:"Your campaign brief has been submitted as a draft for WORKHUB review. It is not approved for traffic; no funds have been reserved or paid out.",campaign:result.rows[0]},201);
    }catch(e){
      if(e?.code==="23505")return json(res,{error:"A campaign has already been created for this funded invoice."},409);
      console.error("WORKHUB_ADVERTISER_SELF_SERVICE_CAMPAIGN_FAILED",{code:e?.code||"UNKNOWN"});
      return json(res,{error:"Your campaign brief could not be submitted right now."},503);
    }
  });

  app.get("/api/admin/advertiser/campaigns",auth,admin,async(req,res)=>{
    try{
      const r=await pool.query("SELECT c.*,p.external_reference,p.total_amount_kes,p.reward_budget_kes,p.status AS payment_status,p.paid_at,bf.available_amount,bf.reserved_amount,r.business_name,r.contact_email FROM advertiser_campaigns c JOIN advertiser_campaign_payments p ON p.id=c.payment_id JOIN advertiser_campaign_requests r ON r.id=c.request_id JOIN business_funds bf ON bf.id=c.funding_id ORDER BY c.created_at DESC LIMIT 200");
      return json(res,{campaigns:r.rows});
    }catch(e){console.error("WORKHUB_ADVERTISER_CAMPAIGN_QUEUE_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Advertiser campaign queue is temporarily unavailable."},503);}
  });


  app.get("/api/admin/advertiser/traffic-permissions",auth,admin,async(req,res)=>{
    try {
      const r=await pool.query("SELECT c.id AS campaign_id,c.campaign_reference,c.campaign_name,c.traffic_policy,c.traffic_permission_reference AS advertiser_claim,COALESCE(tp.status,'pending') AS status,tp.provider_name,tp.evidence_type,tp.evidence_reference,tp.review_note,tp.reviewed_by::text,tp.reviewed_at FROM advertiser_campaigns c LEFT JOIN advertiser_campaign_traffic_permissions tp ON tp.campaign_id=c.id WHERE c.traffic_policy IN ('incentivized','both') ORDER BY c.created_at DESC LIMIT 300");
      return json(res,{permissions:r.rows});
    } catch(e) { console.error("WORKHUB_TRAFFIC_PERMISSION_QUEUE_FAILED",{code:e?.code||"UNKNOWN"}); return json(res,{error:"Traffic permission review queue is temporarily unavailable."},503); }
  });

  app.patch("/api/admin/advertiser/traffic-permissions/:id",auth,admin,async(req,res)=>{
    const status=String(req.body?.status||"").trim(),providerName=String(req.body?.providerName||"").trim().slice(0,160),evidenceType=String(req.body?.evidenceType||"").trim(),evidenceReference=String(req.body?.evidenceReference||"").trim().slice(0,500),reviewNote=String(req.body?.reviewNote||"").trim().slice(0,2000);
    if(!["approved","rejected","revoked"].includes(status))return json(res,{error:"Choose approved, rejected or revoked."},400);
    if(status==="approved"&&(providerName.length<2||!["provider_contract","provider_policy","written_approval","other"].includes(evidenceType)||evidenceReference.length<6||reviewNote.length<10))return json(res,{error:"Approval requires provider name, evidence type, verifiable reference and review note."},400);
    if(status!=="approved"&&reviewNote.length<3)return json(res,{error:"Record a short reason for this decision."},400);
    const client=await pool.connect();
    try {
      await client.query("BEGIN");
      const campaign=(await client.query("SELECT id,traffic_policy FROM advertiser_campaigns WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];
      if(!campaign||!["incentivized","both"].includes(campaign.traffic_policy)){await client.query("ROLLBACK");return json(res,{error:"Campaign permission request not found."},404);}
      const saved=await client.query("INSERT INTO advertiser_campaign_traffic_permissions(campaign_id,provider_name,status,evidence_type,evidence_reference,review_note,reviewed_by,reviewed_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,now(),now()) ON CONFLICT(campaign_id) DO UPDATE SET provider_name=EXCLUDED.provider_name,status=EXCLUDED.status,evidence_type=EXCLUDED.evidence_type,evidence_reference=EXCLUDED.evidence_reference,review_note=EXCLUDED.review_note,reviewed_by=EXCLUDED.reviewed_by,reviewed_at=now(),updated_at=now() RETURNING id,campaign_id,provider_name,status,evidence_type,evidence_reference,reviewed_by,reviewed_at",[campaign.id,providerName||null,status,status==="approved"?evidenceType:null,status==="approved"?evidenceReference:null,reviewNote,req.user.id]);
      await client.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,$2,'advertiser_campaign',$3,$4::jsonb)",[req.user.id,"advertiser_traffic_permission_"+status,campaign.id,JSON.stringify({providerName:providerName||null,status,evidenceType:status==="approved"?evidenceType:null,evidenceReference:status==="approved"?evidenceReference:null,reviewNote})]);
      await client.query("COMMIT");
      return json(res,{permission:saved.rows[0],message:"Provider permission recorded. This does not approve the campaign, activate traffic or authorize payouts."});
    } catch(e) { await client.query("ROLLBACK").catch(()=>{}); console.error("WORKHUB_TRAFFIC_PERMISSION_REVIEW_FAILED",{code:e?.code||"UNKNOWN"}); return json(res,{error:"Traffic permission decision could not be saved."},503); }
    finally { client.release(); }
  });

  app.patch("/api/admin/advertiser/campaigns/:id",auth,admin,async(req,res)=>{
    const status=String(req.body?.status||"").trim(),notes=String(req.body?.adminNotes||"").trim();
    if(!["draft","reviewing","approved","rejected"].includes(status)||notes.length>3000)return json(res,{error:"Choose a valid review status and keep notes under 3,000 characters."},400);
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      const current=(await client.query("SELECT * FROM advertiser_campaigns WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];
      if(!current){await client.query("ROLLBACK");return json(res,{error:"Advertiser campaign not found."},404);}
      const allowed=(current.status==="draft"&&["draft","reviewing","rejected"].includes(status))||(current.status==="reviewing"&&["reviewing","approved","rejected","draft"].includes(status))||(current.status==="rejected"&&status==="draft")||(current.status==="approved"&&status==="approved");
      if(!allowed){await client.query("ROLLBACK");return json(res,{error:"This campaign review transition is not allowed. Approved campaigns cannot go live until the separate launch and tracking stage."},409);}
      if(status==="approved"&&current.traffic_policy!=="non_incentivized"){
        const permission=(await client.query("SELECT 1 FROM advertiser_campaign_traffic_permissions WHERE campaign_id=$1 AND status='approved' AND length(coalesce(provider_name,''))>=2 AND evidence_type IS NOT NULL AND length(coalesce(evidence_reference,''))>=6 AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL",[current.id])).rowCount;
        if(!permission){await client.query("ROLLBACK");return json(res,{error:"Incentivized or mixed traffic cannot be approved until WORKHUB independently records provider-specific permission."},409);}
      }
      const updated=await client.query("UPDATE advertiser_campaigns SET status=$1,admin_notes=$2,approved_by=CASE WHEN $1='approved' THEN $3 ELSE NULL END,approved_at=CASE WHEN $1='approved' THEN COALESCE(approved_at,now()) ELSE NULL END,updated_at=now() WHERE id=$4 RETURNING campaign_reference,status,updated_at",[status,notes||null,req.user.id,current.id]);
      await client.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,$2,'advertiser_campaign',$3,$4::jsonb)",[req.user.id,"advertiser_campaign_"+status,current.id,JSON.stringify({previousStatus:current.status,newStatus:status,notes:notes||null})]);
      await client.query("COMMIT");
      return json(res,{campaign:updated.rows[0],message:"Campaign review saved. Approval does not activate traffic or initiate settlement."});
    }catch(e){await client.query("ROLLBACK").catch(()=>{});console.error("WORKHUB_ADVERTISER_CAMPAIGN_REVIEW_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Campaign review could not be saved."},503);}
    finally{client.release();}
  });

  app.get("/api/admin/advertiser/campaign-requests",deps.auth,admin,async(req,res)=>{
    try {
      const r=await pool.query("SELECT id,request_reference,business_name,contact_name,contact_email,contact_phone,business_website,campaign_type,campaign_objective,target_audience,campaign_brief,proposed_budget_kes,target_start_date,status,admin_notes,created_at,updated_at FROM advertiser_campaign_requests ORDER BY created_at DESC LIMIT 200");
      return json(res,{requests:r.rows});
    } catch(e) {
      console.error("WORKHUB_ADVERTISER_QUEUE_FAILED",{code:e?.code||"UNKNOWN"});
      return json(res,{error:"Campaign request queue is temporarily unavailable."},503);
    }
  });
  app.patch("/api/admin/advertiser/campaign-requests/:id",deps.auth,admin,async(req,res)=>{
    try {
      const status=String(req.body.status||"").trim();
      const notes=String(req.body.adminNotes||"").trim();
      if(!statuses.has(status)||notes.length>3000) return json(res,{error:"Choose a valid review status and keep notes under 3,000 characters."},400);
      const r=await pool.query("UPDATE advertiser_campaign_requests SET status=$1,admin_notes=$2,updated_at=now() WHERE id=$3 RETURNING request_reference,status,updated_at",[status,notes||null,req.params.id]);
      if(!r.rowCount) return json(res,{error:"Campaign request not found."},404);
      return json(res,{request:r.rows[0]});
    } catch(e) {
      console.error("WORKHUB_ADVERTISER_REVIEW_FAILED",{code:e?.code||"UNKNOWN"});
      return json(res,{error:"Campaign request could not be updated."},503);
    }
  });



  // A linked advertiser can see only their own request, invoice state and campaign review records.
  app.get("/api/my/advertiser-workspace",partnerAuth,async(req,res)=>{
    try{
      const request=(await pool.query("SELECT id,request_reference,business_name,campaign_type,campaign_objective,target_audience,campaign_brief,proposed_budget_kes,target_start_date,status,admin_notes,created_at,updated_at FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id])).rows[0];
      if(!request)return json(res,{request:null,payments:[],campaigns:[]});
      const [payments,campaigns]=await Promise.all([
        pool.query("SELECT p.id,p.external_reference,p.total_amount_kes,p.reward_budget_kes,p.workhub_fee_kes,p.status,p.paid_at,p.created_at FROM advertiser_campaign_payments p WHERE p.request_id=$1 ORDER BY p.created_at DESC LIMIT 20",[request.id]),
        pool.query("SELECT c.campaign_reference,c.campaign_name,c.campaign_model,c.conversion_event,c.target_countries,c.placement_scope,c.traffic_policy,c.reward_per_conversion_kes,c.max_conversions,c.budget_kes,c.start_date,c.end_date,c.status,c.admin_notes,c.created_at,c.updated_at,p.status AS payment_status FROM advertiser_campaigns c JOIN advertiser_campaign_payments p ON p.id=c.payment_id WHERE c.request_id=$1 ORDER BY c.created_at DESC LIMIT 50",[request.id])
      ]);
      return json(res,{request,payments:payments.rows,campaigns:campaigns.rows});
    }catch(e){console.error("WORKHUB_ADVERTISER_WORKSPACE_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Advertiser workspace details are temporarily unavailable."},503);}
  });

  app.get("/api/my/advertiser-analytics",partnerAuth,async(req,res)=>{
    try{
      const request=await pool.query("SELECT id,request_reference,business_name,status FROM advertiser_campaign_requests WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);
      if(!request.rowCount)return json(res,{error:"No advertiser request is linked to this account."},404);
      const requestRow=request.rows[0];
      const summary=await pool.query("SELECT COUNT(DISTINCT c.id)::int AS campaigns,COUNT(DISTINCT c.id) FILTER(WHERE c.status='approved')::int AS approved_campaigns,COUNT(DISTINCT cl.id)::int AS clicks,COUNT(DISTINCT cv.id)::int AS conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='pending')::int AS pending_conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='rejected')::int AS rejected_conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='reversed')::int AS reversed_conversions,COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_conversion_value_kes,(SELECT COALESCE(SUM(budget_kes),0)::bigint FROM advertiser_campaigns WHERE request_id=$1) AS campaign_budget_kes FROM advertiser_campaigns c LEFT JOIN publisher_campaign_placements p ON p.campaign_id=c.id LEFT JOIN campaign_clicks cl ON cl.placement_id=p.id LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id WHERE c.request_id=$1",[requestRow.id]);
      const periods=await Promise.all([
        pool.query("SELECT date_trunc('day',cl.clicked_at)::date AS period_start,COUNT(DISTINCT cl.id)::int AS clicks,COUNT(DISTINCT cv.id)::int AS conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_value_kes FROM advertiser_campaigns c JOIN publisher_campaign_placements p ON p.campaign_id=c.id JOIN campaign_clicks cl ON cl.placement_id=p.id LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id WHERE c.request_id=$1 AND cl.clicked_at>=now()-interval '30 days' GROUP BY 1 ORDER BY 1",[requestRow.id]),
        pool.query("SELECT date_trunc('week',cl.clicked_at)::date AS period_start,COUNT(DISTINCT cl.id)::int AS clicks,COUNT(DISTINCT cv.id)::int AS conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_value_kes FROM advertiser_campaigns c JOIN publisher_campaign_placements p ON p.campaign_id=c.id JOIN campaign_clicks cl ON cl.placement_id=p.id LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id WHERE c.request_id=$1 AND cl.clicked_at>=now()-interval '12 weeks' GROUP BY 1 ORDER BY 1",[requestRow.id]),
        pool.query("SELECT date_trunc('month',cl.clicked_at)::date AS period_start,COUNT(DISTINCT cl.id)::int AS clicks,COUNT(DISTINCT cv.id)::int AS conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_value_kes FROM advertiser_campaigns c JOIN publisher_campaign_placements p ON p.campaign_id=c.id JOIN campaign_clicks cl ON cl.placement_id=p.id LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id WHERE c.request_id=$1 AND cl.clicked_at>=now()-interval '12 months' GROUP BY 1 ORDER BY 1",[requestRow.id]),
        pool.query("SELECT c.campaign_reference,c.campaign_name,c.status,c.campaign_model,c.budget_kes,c.start_date,c.end_date,COUNT(DISTINCT cl.id)::int AS clicks,COUNT(DISTINCT cv.id)::int AS conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_value_kes FROM advertiser_campaigns c LEFT JOIN publisher_campaign_placements p ON p.campaign_id=c.id LEFT JOIN campaign_clicks cl ON cl.placement_id=p.id LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id WHERE c.request_id=$1 GROUP BY c.id ORDER BY c.created_at DESC",[requestRow.id])
      ]);
      const s=summary.rows[0];
      return json(res,{request:{reference:requestRow.request_reference,business_name:requestRow.business_name,status:requestRow.status},summary:{...s,conversion_rate_percent:Number(s.clicks)?Number((Number(s.conversions)/Number(s.clicks)*100).toFixed(2)):0},periods:{daily:periods[0].rows,weekly:periods[1].rows,monthly:periods[2].rows},campaigns:periods[3].rows,definitions:{confirmed_value:"Confirmed conversion value for campaign reporting; not a payment collected from or paid to you.",pending:"Pending conversions are awaiting validation and are excluded from confirmed value.",windows:{daily:"Last 30 days",weekly:"Last 12 weeks",monthly:"Last 12 months"}}});
    }catch(e){console.error("WORKHUB_ADVERTISER_ANALYTICS_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Advertiser analytics are temporarily unavailable."},503);}
  });

}
module.exports={ensureAdvertiserSchema,registerAdvertisers};
