const crypto = require("crypto");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BLOCKED = /casino|gambl|betting|sportsbook|wager|lottery|poker|deposit|make a purchase|purchase required|paid trial|subscription|credit card|crypto|bitcoin|forex|binary option|investment|loan application/i;

function secureEqual(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

async function ensureProviderSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS provider_offer_clicks (
      click_token text PRIMARY KEY,
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      offer_id text NOT NULL,
      offer_name text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_provider_click_member_created ON provider_offer_clicks(member_id,created_at DESC)");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS provider_leads (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      provider text NOT NULL,
      provider_transaction_id text NOT NULL,
      member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      offer_id text NOT NULL,
      task_name text NOT NULL,
      provider_payout_usd numeric(18,6) NOT NULL DEFAULT 0,
      provider_reward_value numeric(24,8),
      provider_reward_currency text,
      status text NOT NULL DEFAULT 'provider_confirmed'
        CHECK(status IN ('provider_confirmed','provider_reversed','paid','reversal_after_payment','rejected')),
      reward_kes bigint,
      funding_id uuid REFERENCES business_funds(id) ON DELETE RESTRICT,
      paid_by uuid REFERENCES members(id) ON DELETE SET NULL,
      paid_at timestamptz,
      raw_event jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(provider,provider_transaction_id)
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_provider_leads_status_created ON provider_leads(status,created_at DESC)");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_provider_leads_member_created ON provider_leads(member_id,created_at DESC)");
}

function config() {
  return {
    appId: String(process.env.MONLIX_APP_ID || "").trim(),
    apiKey: String(process.env.MONLIX_API_KEY || "").trim(),
    secret: String(process.env.MONLIX_SECRET_KEY || "").trim(),
    enabled: process.env.WORKHUB_MONLIX_ENABLED === "true"
  };
}

async function fetchMonlixOffers() {
  const c = config();
  if (!c.enabled || !c.appId || !c.apiKey || !c.secret) {
    const e = new Error("Monlix is not connected yet. Provider approval and WORKHUB-specific API credentials are required.");
    e.status = 503;
    throw e;
  }
  const token = crypto.createHash("md5").update(c.apiKey + c.secret).digest("hex");
  const url = new URL("https://api.monlix.com/api/static");
  url.searchParams.set("appid", c.appId);
  url.searchParams.set("token", token);
  const response = await fetch(url, {headers:{Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error("Monlix offer inventory could not be retrieved.");
  const payload = await response.json();
  const campaigns = Array.isArray(payload?.campaigns) ? payload.campaigns : [];
  return campaigns.filter(o => {
    const countries = Array.isArray(o.countries) ? o.countries.map(x => String(x).toUpperCase()) : [];
    const category = Array.isArray(o.categories) ? o.categories.join(" ") : String(o.categories || "");
    const description = String(o.description || "");
    const name = String(o.name || "");
    const text = [name,description,category].join(" ");
    return countries.some(x => x === "KE" || x === "ALL") &&
      !BLOCKED.test(text) &&
      typeof o.url === "string" && o.url.startsWith("https://api.monlix.com/") &&
      Number.isFinite(Number(o.payout)) && Number(o.payout) > 0;
  }).slice(0,150);
}

function cpxConfig() {
  return {appId:String(process.env.CPX_APP_ID||"").trim(),secureHash:String(process.env.CPX_SECURE_HASH||"").trim(),enabled:process.env.WORKHUB_CPX_ENABLED==="true"};
}
async function fetchCpxSurveys(req) {
  const c=cpxConfig();
  if(!c.enabled||!c.appId||!c.secureHash){const e=new Error("CPX Research is not connected yet. Publisher approval and WORKHUB-specific credentials are required.");e.status=503;throw e;}
  const userId=String(req.user.id),url=new URL("https://live-api.cpx-research.com/api/get-surveys.php");
  url.searchParams.set("app_id",c.appId);url.searchParams.set("ext_user_id",userId);url.searchParams.set("output_method","api");
  url.searchParams.set("ip_user",String(req.ip||"").replace(/^::ffff:/,""));url.searchParams.set("user_agent",String(req.get("user-agent")||"").slice(0,500));
  url.searchParams.set("limit","12");url.searchParams.set("secure_hash",crypto.createHash("md5").update(userId+"-"+c.secureHash).digest("hex"));
  const response=await fetch(url,{headers:{Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error("CPX Research survey inventory could not be retrieved.");
  const payload=await response.json();if(payload?.status!=="success"||!Array.isArray(payload.surveys))throw new Error("CPX Research did not return a valid survey list.");
  const surveys=payload.surveys.map(s=>{const href=String(s.href_new||s.href||"");let safeUrl=null;try{const parsed=new URL(href);if(parsed.protocol==="https:"&&(parsed.hostname==="cpx-research.com"||parsed.hostname.endsWith(".cpx-research.com")))safeUrl=parsed.toString();}catch{}if(!safeUrl)return null;return{id:String(s.id||""),minutes:Number(s.loi)||null,payout:Number.isFinite(Number(s.payout))?Number(s.payout):null,publisherPayoutUsd:Number.isFinite(Number(s.payout_publisher_usd))?Number(s.payout_publisher_usd):null,qualityScore:Number.isFinite(Number(s.quality_score??s.score))?Number(s.quality_score??s.score):null,webcamRequired:String(s.webcam)==="1",url:safeUrl};}).filter(s=>s&&s.id).slice(0,12);
  return{surveys,countAvailable:Number(payload.count_available_surveys)||surveys.length,countReturned:surveys.length};
}
function bitlabsConfig() {
  return {appToken:String(process.env.BITLABS_APP_TOKEN||"").trim(),appSecret:String(process.env.BITLABS_APP_SECRET||"").trim(),enabled:process.env.WORKHUB_BITLABS_ENABLED==="true"};
}
function verifyBitlabsCallback(req,secret) {
  const publicUrl=String(process.env.WORKHUB_PUBLIC_URL||"").trim();
  if(!publicUrl)return false;
  let origin;
  try { origin=new URL(publicUrl).origin; } catch { return false; }
  const rawUrl=origin+String(req.originalUrl||"");
  const marker=rawUrl.lastIndexOf("&hash=");
  if(marker<0)return false;
  const supplied=rawUrl.slice(marker+6);
  if(!/^[a-f0-9]{40}$/i.test(supplied)||supplied.includes("&"))return false;
  const expected=crypto.createHmac("sha1",secret).update(rawUrl.slice(0,marker)).digest("hex");
  return secureEqual(expected.toLowerCase(),supplied.toLowerCase());
}
function bitlabsWallUrl(req) {
  const c=bitlabsConfig();
  if(!c.enabled||!c.appToken||!c.appSecret){const e=new Error("BitLabs is not connected yet. Publisher approval and WORKHUB-specific credentials are required.");e.status=503;throw e;}
  const url=new URL("https://web.bitlabs.ai/");
  url.searchParams.set("uid",String(req.user.id));
  url.searchParams.set("token",c.appToken);
  url.searchParams.set("display_mode","surveys,offers,gaming");
  url.searchParams.set("sdk","TAB");
  return url.toString();
}
function registerProviders(app, {pool,auth,admin,tx,json,ledger,id}) {
  app.get("/api/my/bitlabs-wall",auth,(req,res)=>{
    try{return json(res,{provider:"BitLabs",url:bitlabsWallUrl(req)});}
    catch(e){return json(res,{error:e.message},e.status||503);}
  });
  const bitlabsCallback=async(req,res)=>{
    try {
      const c=bitlabsConfig();
      if(!c.enabled||!c.appSecret)return res.status(503).type("text").send("provider disabled");
      if(!verifyBitlabsCallback(req,c.appSecret))return res.status(403).type("text").send("invalid signature");
      const q=req.query||{};
      const memberId=String(q.uid||"").trim(),txId=String(q.tx||"").trim();
      const state=String(q.offer_state||"").trim().toUpperCase();
      const reward=Number(q.val||0),usd=Number(q.usd||0);
      const offerId=String(q.offer_id||"bitlabs").slice(0,120);
      const taskName=String(q.task_name||q.offer_name||"BitLabs assignment").slice(0,300);
      const ref=String(q.ref||"").trim();
      if(!UUID_RE.test(memberId)||txId.length<1||txId.length>200||!["COMPLETED","PENDING","RECONCILED","NONE"].includes(state)||!Number.isFinite(reward)||reward<0||!Number.isFinite(usd)||usd<0)return res.status(400).type("text").send("invalid callback");
      if(state==="PENDING"||state==="NONE")return res.status(200).type("text").send("ok");
      await tx(async db=>{
        const targetTx=state==="RECONCILED"&&ref?ref:txId;
        const prior=(await db.query("SELECT * FROM provider_leads WHERE provider='bitlabs' AND provider_transaction_id=$1 FOR UPDATE",[targetTx])).rows[0];
        if(state==="COMPLETED") {
          if(prior) {
            if(prior.member_id!==memberId)throw Error("BitLabs transaction member mismatch");
            if(prior.status!=="paid")await db.query("UPDATE provider_leads SET status='provider_confirmed',provider_payout_usd=$1,provider_reward_value=$2,provider_reward_currency='BitLabs app currency',task_name=$3,raw_event=$4::jsonb,updated_at=now() WHERE id=$5",[usd,reward,taskName,JSON.stringify({state,txId,offerId,taskName,reward,usd,ref}),prior.id]);
          } else {
            await db.query("INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('bitlabs',$1,$2,$3,$4,$5,$6,'BitLabs app currency','provider_confirmed',$7::jsonb)",[txId,memberId,offerId,taskName,usd,reward,JSON.stringify({state,txId,offerId,taskName,reward,usd,ref})]);
          }
        } else if(state==="RECONCILED") {
          if(prior) {
            if(prior.member_id!==memberId)throw Error("BitLabs reconciliation member mismatch");
            await db.query("UPDATE provider_leads SET status=CASE WHEN status='paid' THEN 'reversal_after_payment' ELSE 'provider_reversed' END,updated_at=now(),raw_event=$1::jsonb WHERE id=$2",[JSON.stringify({state,txId,ref,reward,usd,offerId}),prior.id]);
          } else {
            await db.query("INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('bitlabs',$1,$2,$3,$4,$5,$6,'BitLabs app currency','provider_reversed',$7::jsonb) ON CONFLICT(provider,provider_transaction_id) DO NOTHING",[txId,memberId,offerId,taskName,usd,reward,JSON.stringify({state,txId,ref,reward,usd,offerId})]);
          }
        }
      });
      return res.status(200).type("text").send("ok");
    } catch(e) {
      console.error("WORKHUB_BITLABS_CALLBACK_ERROR",e);
      return res.status(500).type("text").send("retry");
    }
  };
  app.get("/api/providers/bitlabs/callback",bitlabsCallback);
  app.get("/api/my/cpx-surveys",auth,async(req,res)=>{try{return json(res,{provider:"CPX Research",...await fetchCpxSurveys(req)});}catch(e){return json(res,{error:e.message},e.status||502);}});
  app.get("/api/my/provider-offers", auth, async (req,res) => {
    try {
      const offers = await fetchMonlixOffers();
      return json(res, {
        provider:"Monlix",
        offers:offers.map(o=>({
          id:String(o.id),
          name:String(o.name || "Partner assignment").slice(0,180),
          description:String(o.description || "").slice(0,1200),
          payoutUsd:Number(o.payout),
          categories:Array.isArray(o.categories)?o.categories.map(String):[],
          platform:String(o.os || o.oss || "all"),
          image:typeof o.image==="string" && /^https:\/\//.test(o.image)?o.image:null
        }))
      });
    } catch(e) {
      return json(res,{error:e.message},e.status||502);
    }
  });

  app.post("/api/my/provider-offers/:offerId/launch", auth, async (req,res) => {
    try {
      const offers = await fetchMonlixOffers();
      const offer = offers.find(o=>String(o.id)===String(req.params.offerId));
      if (!offer) return json(res,{error:"This offer is no longer available for Kenya."},404);
      const clickToken=crypto.randomBytes(24).toString("hex");
      const target=String(offer.url).replace(/\{\{userid\}\}/gi,req.user.id);
      const parsed=new URL(target);
      parsed.searchParams.set("subId",clickToken);
      if(parsed.protocol!=="https:"||parsed.hostname!=="api.monlix.com")return json(res,{error:"Provider tracking link is invalid."},502);
      await pool.query(
        "INSERT INTO provider_offer_clicks(click_token,member_id,offer_id,offer_name) VALUES($1,$2,$3,$4)",
        [clickToken,req.user.id,String(offer.id),String(offer.name||"Partner assignment").slice(0,180)]
      );
      return json(res,{url:parsed.toString()});
    } catch(e) {
      return json(res,{error:e.message},e.status||400);
    }
  });

  const monlixPostback = async (req,res) => {
    try {
      const c=config();
      if(!c.enabled||!c.secret)return res.status(503).type("text").send("provider disabled");
      const p={...(req.query||{}),...(req.body||{})};
      if(!secureEqual(p.secretKey,c.secret))return res.status(403).type("text").send("invalid secret");
      const clickToken=String(p.subId||"").trim();
      const providerUserId=String(p.userId||"").trim();
      const transactionId=String(p.transactionId||"").trim();
      const taskName=String(p.taskName||"Partner assignment").trim().slice(0,300);
      const status=String(p.status||"");
      const payout=Number(p.payout||0);
      const rewardValue=Number(p.rewardValue||0);
      if(!/^[a-f0-9]{48}$/i.test(clickToken)||!UUID_RE.test(providerUserId)||transactionId.length<5||transactionId.length>200||!["1","2"].includes(status)||!Number.isFinite(payout)||payout<0) {
        return res.status(400).type("text").send("invalid callback");
      }
      const click=(await pool.query(
        "SELECT * FROM provider_offer_clicks WHERE click_token=$1 AND member_id=$2 AND created_at>now()-interval '45 days'",
        [clickToken,providerUserId]
      )).rows[0];
      if(!click)return res.status(404).type("text").send("unknown click");
      await tx(async db=>{
        const prior=(await db.query("SELECT * FROM provider_leads WHERE provider='monlix' AND provider_transaction_id=$1 FOR UPDATE",[transactionId])).rows[0];
        if(status==="1") {
          if(prior)return;
          await db.query(
            "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,provider_reward_value,provider_reward_currency,status,raw_event) VALUES('monlix',$1,$2,$3,$4,$5,$6,$7,'provider_confirmed',$8::jsonb)",
            [transactionId,click.member_id,click.offer_id,taskName,payout,Number.isFinite(rewardValue)?rewardValue:null,String(p.rewardCurrency||"").slice(0,40)||null,JSON.stringify({status,userId:providerUserId,subId:clickToken,transactionId,payout,rewardValue:p.rewardValue||null})]
          );
        } else if(prior) {
          await db.query(
            "UPDATE provider_leads SET status=CASE WHEN status='paid' THEN 'reversal_after_payment' ELSE 'provider_reversed' END,updated_at=now(),raw_event=$1::jsonb WHERE id=$2",
            [JSON.stringify({status,transactionId,chargeback:true}),prior.id]
          );
        } else {
          await db.query(
            "INSERT INTO provider_leads(provider,provider_transaction_id,member_id,offer_id,task_name,provider_payout_usd,status,raw_event) VALUES('monlix',$1,$2,$3,$4,$5,'provider_reversed',$6::jsonb)",
            [transactionId,click.member_id,click.offer_id,taskName,payout,JSON.stringify({status,transactionId,chargeback:true})]
          );
        }
      });
      return res.status(200).type("text").send("ok");
    } catch(e) {
      console.error("WORKHUB_MONLIX_POSTBACK_ERROR",e);
      return res.status(500).type("text").send("retry");
    }
  };
  app.get("/api/providers/monlix/postback",monlixPostback);
  app.post("/api/providers/monlix/postback",monlixPostback);

  app.get("/api/admin/provider-leads",auth,admin,async(req,res)=>{
    const r=await pool.query(
      "SELECT l.id,l.provider,l.provider_transaction_id,l.member_id,l.offer_id,l.task_name,l.provider_payout_usd,l.status,l.reward_kes,l.created_at,m.full_name AS member_name,m.email FROM provider_leads l JOIN members m ON m.id=l.member_id ORDER BY l.created_at DESC LIMIT 200"
    );
    const funds=await pool.query("SELECT id,source_name,available_amount FROM business_funds WHERE available_amount>0 ORDER BY created_at DESC LIMIT 100");
    return json(res,{leads:r.rows,funds:funds.rows,connection:{monlixEnabled:config().enabled,credentialsConfigured:Boolean(config().appId&&config().apiKey&&config().secret),cpxEnabled:cpxConfig().enabled,cpxCredentialsConfigured:Boolean(cpxConfig().appId&&cpxConfig().secureHash),bitlabsEnabled:bitlabsConfig().enabled,bitlabsCredentialsConfigured:Boolean(bitlabsConfig().appToken&&bitlabsConfig().appSecret)}});
  });

  app.post("/api/admin/provider-leads/:id/approve",auth,admin,async(req,res)=>{
    try {
      const reward=Number(req.body.rewardKes);
      const fundingId=String(req.body.fundingId||"");
      if(!Number.isSafeInteger(reward)||reward<1||reward>1000000)throw Error("Enter the approved worker reward in whole KSh.");
      await tx(async db=>{
        const lead=(await db.query("SELECT * FROM provider_leads WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];
        if(!lead||lead.status!=="provider_confirmed")throw Error("Only a provider-confirmed lead can be approved and paid.");
        const fund=(await db.query("SELECT * FROM business_funds WHERE id=$1 FOR UPDATE",[fundingId])).rows[0];
        if(!fund||Number(fund.available_amount)<reward)throw Error("Your selected owner KES fund does not have enough available money.");
        const wallet=(await db.query("SELECT * FROM wallets WHERE member_id=$1 FOR UPDATE",[lead.member_id])).rows[0];
        if(!wallet)throw Error("Member wallet not found.");
        const next=Number(wallet.earnings_balance)+reward;
        await db.query("UPDATE business_funds SET available_amount=available_amount-$1 WHERE id=$2",[reward,fund.id]);
        await db.query("UPDATE wallets SET earnings_balance=$1,available_balance=$2,updated_at=now() WHERE id=$3",[next,Number(wallet.service_balance)+next,wallet.id]);
        await ledger(db,{memberId:lead.member_id,walletId:wallet.id,bucket:"earnings",type:"provider_task_reward",amount:reward,balance:next,reference:"provider-reward:"+lead.id,description:"Approved partner task: "+lead.task_name});
        await db.query("UPDATE provider_leads SET status='paid',reward_kes=$1,funding_id=$2,paid_by=$3,paid_at=now(),updated_at=now() WHERE id=$4",[reward,fund.id,req.user.id,lead.id]);
        await db.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Partner work approved',$2,'task_review')",[lead.member_id,"Your completed partner assignment was verified and KSh "+reward.toLocaleString("en-KE")+" has been added to your WORKHUB earnings balance."]);
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'provider_task_reward_paid','provider_lead',$2,$3::jsonb)",[req.user.id,lead.id,JSON.stringify({provider:lead.provider,providerTransactionId:lead.provider_transaction_id,memberId:lead.member_id,rewardKes:reward,fundingId:fund.id,providerPayoutUsd:lead.provider_payout_usd})]);
      });
      return json(res,{message:"Provider-confirmed work approved. The member's WORKHUB earnings have been credited from your owner-funded KES balance."});
    } catch(e) { return json(res,{error:e.message},400); }
  });

  app.post("/api/admin/provider-leads/:id/reject",auth,admin,async(req,res)=>{
    try {
      const note=String(req.body.note||"").trim();
      if(note.length<10||note.length>1000)throw Error("Enter a clear reason for rejecting this provider lead.");
      await tx(async db=>{
        const lead=(await db.query("SELECT * FROM provider_leads WHERE id=$1 FOR UPDATE",[req.params.id])).rows[0];
        if(!lead||lead.status!=="provider_confirmed")throw Error("Only pending provider-confirmed leads can be rejected.");
        await db.query("UPDATE provider_leads SET status='rejected',updated_at=now() WHERE id=$1",[lead.id]);
        await db.query("INSERT INTO user_notifications(recipient_member_id,title,body,category) VALUES($1,'Partner work not approved',$2,'task_review')",[lead.member_id,"Your partner assignment was not approved: "+note]);
        await db.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,'provider_task_reward_rejected','provider_lead',$2,$3::jsonb)",[req.user.id,lead.id,JSON.stringify({provider:lead.provider,providerTransactionId:lead.provider_transaction_id,reason:note})]);
      });
      return json(res,{message:"Provider lead rejected; no worker reward was credited."});
    } catch(e) { return json(res,{error:e.message},400); }
  });
}

module.exports = {ensureProviderSchema,registerProviders};
