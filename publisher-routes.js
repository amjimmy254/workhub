const crypto=require("crypto");
const dns=require("node:dns/promises");
const net=require("node:net");
const rateLimit=require("express-rate-limit");

async function ensurePublisherSchema(pool){
 await pool.query(`
  CREATE TABLE IF NOT EXISTS publisher_applications(
   id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
   application_reference text NOT NULL UNIQUE,
   publisher_name text NOT NULL,
   contact_name text NOT NULL,
   contact_email text NOT NULL,
   contact_phone text,
   property_type text NOT NULL CHECK(property_type IN ('website','mobile_app','website_and_app','other')),
   website_url text,
   app_store_url text,
   platform_details text,
   integration_method text,
   traffic_sources text NOT NULL,
   target_countries text NOT NULL,
   monthly_visits_range text NOT NULL,
   audience_description text NOT NULL,
   placement_description text NOT NULL,
   incentive_traffic text NOT NULL CHECK(incentive_traffic IN ('no','yes','not_sure')),
   privacy_policy_url text,
   ownership_confirmed boolean NOT NULL DEFAULT false,
   consented_at timestamptz NOT NULL DEFAULT now(),
   status text NOT NULL DEFAULT 'received' CHECK(status IN ('received','reviewing','approved','declined')),
   admin_notes text,
   created_at timestamptz NOT NULL DEFAULT now(),
   updated_at timestamptz NOT NULL DEFAULT now()
  )
 `);
 await pool.query("ALTER TABLE publisher_applications ADD COLUMN IF NOT EXISTS member_id uuid REFERENCES members(id) ON DELETE SET NULL");
 await pool.query("ALTER TABLE publisher_applications ADD COLUMN IF NOT EXISTS platform_details text");
 await pool.query("ALTER TABLE publisher_applications ADD COLUMN IF NOT EXISTS integration_method text");
 await pool.query("CREATE INDEX IF NOT EXISTS publisher_applications_member_created_idx ON publisher_applications(member_id,created_at DESC)");
 await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS publisher_applications_one_per_member_idx ON publisher_applications(member_id) WHERE member_id IS NOT NULL");
 await pool.query("CREATE INDEX IF NOT EXISTS publisher_applications_status_created_idx ON publisher_applications(status,created_at DESC)");
 await pool.query("CREATE INDEX IF NOT EXISTS publisher_applications_email_created_idx ON publisher_applications(lower(contact_email),created_at DESC)");
 await pool.query("CREATE TABLE IF NOT EXISTS publisher_properties(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),application_id uuid NOT NULL REFERENCES publisher_applications(id) ON DELETE RESTRICT,member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,property_name text NOT NULL,property_url text NOT NULL,hostname text NOT NULL,verification_token text NOT NULL UNIQUE,verification_status text NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending','verified')),review_status text NOT NULL DEFAULT 'pending' CHECK(review_status IN ('pending','approved','rejected','suspended')),verified_at timestamptz,admin_notes text,reviewed_by uuid REFERENCES members(id) ON DELETE SET NULL,reviewed_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(application_id,hostname))");
 await pool.query("CREATE INDEX IF NOT EXISTS publisher_properties_member_created_idx ON publisher_properties(member_id,created_at DESC)");
 await pool.query("CREATE INDEX IF NOT EXISTS publisher_properties_review_idx ON publisher_properties(review_status,verification_status,created_at DESC)");
 await pool.query("CREATE TABLE IF NOT EXISTS publisher_workspace_access(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),application_id uuid NOT NULL UNIQUE REFERENCES publisher_applications(id) ON DELETE RESTRICT,member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','suspended')),granted_by uuid REFERENCES members(id) ON DELETE SET NULL,granted_at timestamptz,admin_notes text,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now())");
 await pool.query("CREATE INDEX IF NOT EXISTS publisher_workspace_access_member_status_idx ON publisher_workspace_access(member_id,status)");
 await pool.query("CREATE TABLE IF NOT EXISTS publisher_integration_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),application_id uuid NOT NULL REFERENCES publisher_applications(id) ON DELETE RESTRICT,member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,property_id uuid NOT NULL REFERENCES publisher_properties(id) ON DELETE RESTRICT,integration_method text NOT NULL CHECK(integration_method IN ('hosted_wall','webview','sdk','api_postback','multiple')),categories text[] NOT NULL DEFAULT '{}',traffic_details text NOT NULL,technical_notes text NOT NULL,status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','reviewing','approved','rejected','suspended')),admin_notes text,reviewed_by uuid REFERENCES members(id) ON DELETE SET NULL,reviewed_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now())");
 await pool.query("CREATE INDEX IF NOT EXISTS publisher_integration_requests_member_idx ON publisher_integration_requests(member_id,created_at DESC)");
 await pool.query("CREATE INDEX IF NOT EXISTS publisher_integration_requests_review_idx ON publisher_integration_requests(status,created_at DESC)");
 await pool.query("CREATE TABLE IF NOT EXISTS publisher_placement_health_state(placement_id uuid PRIMARY KEY,health_status text NOT NULL CHECK(health_status IN ('ready','attention')),issue_codes text[] NOT NULL DEFAULT '{}',checked_at timestamptz NOT NULL DEFAULT now())");
}

function publisherPlacementIssueCodes(row,today=new Date().toISOString().slice(0,10)){
 const issues=[];let urlValid=false,propertyMatch=false;
 try{const u=new URL(row.landing_url),host=u.hostname.toLowerCase();urlValid=u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&host.includes(".")&&!net.isIP(host)&&!host.endsWith(".local")&&host!=="localhost";propertyMatch=(row.approved_property_hosts||[]).some(h=>host===String(h).toLowerCase()||host.endsWith("."+String(h).toLowerCase()));}catch{}
 const checks=[["placement_approved",row.placement_status==="approved"],["publisher_approved",row.publisher_status==="approved"],["workspace_active",row.access_status==="active"],["destination_https",urlValid],["property_match",propertyMatch],["tracking_configured",row.tracking_configured===true],["campaign_approved",row.campaign_status==="approved"],["publisher_scope",["publishers","both"].includes(row.placement_scope)],["campaign_dates",(!row.start_date||String(row.start_date).slice(0,10)<=today)&&(!row.end_date||String(row.end_date).slice(0,10)>=today)],["payment_funded",row.payment_status==="funded"],["launch_live",row.launch_status==="live"]];
 if(["incentivized","both"].includes(row.traffic_policy))checks.push(["traffic_permission",row.traffic_permission_status==="approved"]);
 for(const [code,ok] of checks)if(!ok)issues.push(code);return issues;
}
function registerPublisherRoutes(app,{pool,auth,partnerAuth=auth,admin,json,resolveTxt=dns.resolveTxt,sendPartnerVerificationLink=async()=>{}}){
 const submitLimit=rateLimit({windowMs:60*60*1000,limit:4,standardHeaders:true,legacyHeaders:false,message:{error:"Too many applications from this connection. Please try again later."}});
 const resendAccessLimit=rateLimit({windowMs:60*60*1000,limit:3,standardHeaders:true,legacyHeaders:false,message:{error:"Too many dashboard access emails requested. Please try again later."}});
 app.post("/api/publisher/applications",submitLimit,partnerAuth,async(req,res)=>{
  try{
   const origin=req.get("origin");
   if(origin){
    let parsed;
    try{parsed=new URL(origin);}catch{return json(res,{error:"Request origin could not be verified."},403);}
    if(parsed.host!==req.get("host")||parsed.protocol!=="https:")return json(res,{error:"Request origin could not be verified."},403);
   }
   if(!req.user?.id||!req.user?.email)return json(res,{error:"Sign in with a verified WORKHUB account before submitting a publisher application."},401);
   const b=req.body||{};
   if(String(b.faxNumber||"").trim())return json(res,{message:"Thank you. Your application has been received for review."},202);
   const clean=(v,max)=>String(v||"").trim().replace(/\s+/g," ").slice(0,max);
   const publisherName=clean(b.publisherName,140),contactName=clean(b.contactName,120),email=clean(b.email,254).toLowerCase();
   const phone=clean(b.phone,22),propertyType=clean(b.propertyType,30),website=clean(b.websiteUrl,500),appStore=clean(b.appStoreUrl,500);
   const platformDetails=String(b.platformDetails||"").trim().slice(0,2000),integrationMethod=clean(b.integrationMethods,30);
   const traffic=String(b.trafficSources||"").trim().slice(0,1500),countries=String(b.targetCountries||"").trim().slice(0,500);
   const visits=clean(b.monthlyVisitsRange,30),audience=String(b.audienceDescription||"").trim().slice(0,2000);
   const placement=String(b.placementDescription||"").trim().slice(0,2000),incentive=clean(b.incentiveTraffic,20);
   const privacy=clean(b.privacyPolicyUrl,500),ownership=b.ownershipConfirmed===true||b.ownershipConfirmed==="true";
   const consent=b.consent===true||b.consent==="true";
   const validHttps=value=>{if(!value)return true;try{const u=new URL(value);return u.protocol==="https:"&&u.hostname.includes(".");}catch{return false;}};
   if(publisherName.length<2||contactName.length<2)return json(res,{error:"Enter the publisher name and contact person's name."},400);
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json(res,{error:"Enter a valid contact email."},400);
   if(email!==String(req.user.email).trim().toLowerCase())return json(res,{error:"The application contact email must match your signed-in WORKHUB account email."},403);
   if(phone&&!/^\+?[0-9 ()-]{8,22}$/.test(phone))return json(res,{error:"Enter a valid phone number or leave it blank."},400);
   if(!["website","mobile_app","website_and_app","other"].includes(propertyType))return json(res,{error:"Choose the type of publisher property."},400);
   if(!validHttps(website)||!validHttps(appStore)||!validHttps(privacy))return json(res,{error:"Website, app-store and privacy-policy links must use HTTPS."},400);
   if(!website&&!appStore)return json(res,{error:"Provide a live website, product page, app-store listing or demo URL for review."},400);
   if(platformDetails.length<20)return json(res,{error:"Describe your platform and where the offerwall or campaign would appear."},400);
   if(integrationMethod&&!["hosted_wall","webview","sdk","api_postback","multiple"].includes(integrationMethod))return json(res,{error:"Choose a valid integration preference or leave it as not sure."},400);
   if(traffic.length<10||countries.length<2||!["under_1k","1k_10k","10k_50k","50k_250k","250k_plus","unknown"].includes(visits)||audience.length<20||placement.length<20)return json(res,{error:"Complete the traffic sources, countries, audience and placement details."},400);
   if(!["no","yes","not_sure"].includes(incentive))return json(res,{error:"Tell us whether your traffic is incentivized."},400);
   if(!ownership||!consent)return json(res,{error:"Confirm property ownership and consent to application review."},400);
   const recent=await pool.query("SELECT 1 FROM publisher_applications WHERE member_id=$1 OR (lower(contact_email)=lower($2) AND created_at>now()-interval '24 hours') LIMIT 1",[req.user.id,email]);
   if(recent.rowCount)return json(res,{error:"A publisher application already exists for this account or this email was used in an application during the last 24 hours."},409);
   const reference="WH-PUB-"+crypto.randomBytes(5).toString("hex").toUpperCase();
   await pool.query(
    "INSERT INTO publisher_applications(member_id,application_reference,publisher_name,contact_name,contact_email,contact_phone,property_type,website_url,app_store_url,platform_details,integration_method,traffic_sources,target_countries,monthly_visits_range,audience_description,placement_description,incentive_traffic,privacy_policy_url,ownership_confirmed) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,true)",
    [req.user.id,reference,publisherName,contactName,email,phone||null,propertyType,website||null,appStore||null,platformDetails,integrationMethod||null,traffic,countries,visits,audience,placement,incentive,privacy||null]
   );
   try{
    await sendPartnerVerificationLink(req.user.id,email,"publisher");
   }catch(e){
    console.error("WORKHUB_PUBLISHER_ACCESS_EMAIL_FAILED",{code:e?.code||"UNKNOWN"});
    return json(res,{applicationSaved:true,reference,emailDelivery:"failed",error:"Your application was saved, but WORKHUB could not send the secure dashboard access email. Please try again shortly or use the resend option in your Partner Dashboard."},503);
   }
   return json(res,{reference,emailDelivery:"sent",message:"Your publisher application has been received for manual review. A secure dashboard access link has been sent to your email. Campaign traffic is not authorized until separately approved."},201);
  }catch(e){
   console.error("WORKHUB_PUBLISHER_APPLICATION_FAILED",{code:e?.code||"UNKNOWN"});
   return json(res,{error:"We could not receive your application right now. Please try again later."},503);
  }
 });
 app.post("/api/my/publisher-application/send-access-link",resendAccessLimit,partnerAuth,async(req,res)=>{
  try{
   const memberId=req.user?.id,email=String(req.user?.email||"").trim().toLowerCase();
   if(!memberId||!email)return json(res,{error:"Sign in with your verified WORKHUB account to request a dashboard link."},401);
   const application=await pool.query("SELECT contact_email FROM publisher_applications WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[memberId]);
   if(!application.rowCount)return json(res,{error:"No publisher application is linked to this account."},404);
   if(String(application.rows[0].contact_email||"").trim().toLowerCase()!==email)return json(res,{error:"The publisher application email does not match your signed-in account."},403);
   await sendPartnerVerificationLink(memberId,email,"publisher");
   return json(res,{message:"A fresh, single-use publisher dashboard access link has been sent to your email."});
  }catch(e){
   console.error("WORKHUB_PUBLISHER_ACCESS_RESEND_FAILED",{code:e?.code||"UNKNOWN"});
   return json(res,{error:"The dashboard access email could not be sent. Please try again shortly."},503);
  }
 });
 app.post("/api/my/publisher-application/link",partnerAuth,async(req,res)=>{
  try{
   const email=String(req.user?.email||"").trim().toLowerCase();
   if(!email)return json(res,{error:"A verified email is required to link your publisher application."},403);
   const linked=await pool.query(
    "UPDATE publisher_applications SET member_id=$1,updated_at=now() WHERE id=(SELECT id FROM publisher_applications WHERE lower(contact_email)=lower($2) AND member_id IS NULL ORDER BY created_at DESC LIMIT 1) AND NOT EXISTS (SELECT 1 FROM publisher_applications WHERE member_id=$1) RETURNING application_reference,status,created_at,updated_at",
    [req.user.id,email]
   );
   if(linked.rowCount)return json(res,{application:linked.rows[0],message:"Your publisher application is now linked to your verified WORKHUB account."});
   const existing=await pool.query("SELECT application_reference,status,created_at,updated_at FROM publisher_applications WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);
   if(existing.rowCount)return json(res,{application:existing.rows[0],message:"Your publisher application is already linked to this account."});
   return json(res,{error:"No unlinked publisher application matches your verified account email."},404);
  }catch(e){
   if(e?.code==="23505"){
    try{const existing=await pool.query("SELECT application_reference,status,created_at,updated_at FROM publisher_applications WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);if(existing.rowCount)return json(res,{application:existing.rows[0],message:"Your publisher application is already linked to this account."});}catch{}
   }
   console.error("WORKHUB_PUBLISHER_LINK_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Your publisher application could not be linked right now."},503);
  }
 });
 app.get("/api/my/publisher-application",partnerAuth,async(req,res)=>{
  try{
   const r=await pool.query("SELECT application_reference,status,created_at,updated_at FROM publisher_applications WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);
   return json(res,{application:r.rows[0]||null});
  }catch(e){return json(res,{error:"Publisher application status is temporarily unavailable."},503);}
 });
 app.get("/api/my/publisher-properties",partnerAuth,async(req,res)=>{
  try { const r=await pool.query("SELECT id,property_name,property_url,hostname,verification_status,review_status,verification_token,verified_at,admin_notes,created_at,updated_at FROM publisher_properties WHERE member_id=$1 ORDER BY created_at DESC",[req.user.id]); return json(res,{properties:r.rows.map(p=>({...p,dns_record_name:"_workhub-verification."+p.hostname,dns_record_value:"workhub-verification="+p.verification_token}))}); }
  catch(e) { return json(res,{error:"Publisher properties are temporarily unavailable."},503); }
 });
 app.post("/api/my/publisher-properties",partnerAuth,async(req,res)=>{
  try {
   const name=String(req.body?.propertyName||"").trim().replace(/\s+/g," ").slice(0,120),raw=String(req.body?.propertyUrl||"").trim().slice(0,500);
   let parsed; try { parsed=new URL(raw); } catch { return json(res,{error:"Enter a valid HTTPS website URL."},400); }
   const hostname=parsed.hostname.toLowerCase().replace(/\.$/,"");
   if(parsed.protocol!=="https:"||!hostname.includes(".")||net.isIP(hostname)||hostname==="localhost"||parsed.username||parsed.password||parsed.port||parsed.search||parsed.hash) return json(res,{error:"Use a public HTTPS domain without credentials, a custom port, query string or fragment."},400);
   if(name.length<2) return json(res,{error:"Enter a clear name for this property."},400);
   const appRow=await pool.query("SELECT id,status FROM publisher_applications WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);
   if(!appRow.rowCount) return json(res,{error:"Link your publisher application before adding a property."},403);
   if(appRow.rows[0].status==="declined") return json(res,{error:"A declined publisher application cannot add properties."},403);
   const token=crypto.randomBytes(24).toString("hex");
   const r=await pool.query("INSERT INTO publisher_properties(application_id,member_id,property_name,property_url,hostname,verification_token) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,property_name,property_url,hostname,verification_status,review_status,verification_token,created_at",[appRow.rows[0].id,req.user.id,name,parsed.toString(),hostname,token]);
   const p=r.rows[0]; return json(res,{property:{...p,dns_record_name:"_workhub-verification."+hostname,dns_record_value:"workhub-verification="+token},message:"Property added. Publish the DNS TXT record, then request verification. WORKHUB review is a separate step."},201);
  } catch(e) { if(e?.code==="23505") return json(res,{error:"This domain is already registered to this publisher application."},409); return json(res,{error:"The property could not be added right now."},503); }
 });
 app.post("/api/my/publisher-properties/:id/verify",partnerAuth,async(req,res)=>{
  try {
   const r=await pool.query("SELECT id,hostname,verification_token,verification_status,review_status FROM publisher_properties WHERE id=$1 AND member_id=$2",[req.params.id,req.user.id]);
   if(!r.rowCount) return json(res,{error:"Publisher property not found."},404); const p=r.rows[0];
   if(p.verification_status==="verified") return json(res,{property:{id:p.id,verification_status:p.verification_status,review_status:p.review_status},message:"Domain ownership is already verified."});
   let records=[]; try { records=await resolveTxt("_workhub-verification."+p.hostname); } catch(e) { if(!["ENODATA","ENOTFOUND","ESERVFAIL","ETIMEOUT"].includes(e?.code)) throw e; }
   const expected="workhub-verification="+p.verification_token;
   if(!records.some(parts=>parts.join("")===expected)) return json(res,{error:"The verification TXT record was not found yet. Check the host and value, allow DNS time to update, then retry.",verified:false},422);
   const updated=await pool.query("UPDATE publisher_properties SET verification_status='verified',verified_at=now(),updated_at=now() WHERE id=$1 AND member_id=$2 RETURNING id,verification_status,review_status,verified_at",[p.id,req.user.id]);
   return json(res,{property:updated.rows[0],message:"Domain ownership verified. The property is now waiting for WORKHUB's separate quality and compliance review."});
  } catch(e) { return json(res,{error:"Domain verification is temporarily unavailable. Please retry."},503); }
 });
 app.get("/api/admin/publisher/properties",auth,admin,async(req,res)=>{
  try { const r=await pool.query("SELECT p.id,p.application_id,p.member_id,p.property_name,p.property_url,p.hostname,p.verification_status,p.review_status,p.verified_at,p.admin_notes,p.created_at,a.application_reference,a.publisher_name,a.contact_email FROM publisher_properties p JOIN publisher_applications a ON a.id=p.application_id ORDER BY p.created_at DESC LIMIT 300"); return json(res,{properties:r.rows}); }
  catch(e) { return json(res,{error:"Publisher property review queue is temporarily unavailable."},503); }
 });
 app.patch("/api/admin/publisher/properties/:id",auth,admin,async(req,res)=>{
  try {
   const status=String(req.body?.status||"").trim(),notes=String(req.body?.adminNotes||"").trim();
   if(!["approved","rejected","suspended"].includes(status)||notes.length>3000) return json(res,{error:"Choose a valid property review decision and keep notes under 3,000 characters."},400);
   const r=await pool.query("UPDATE publisher_properties SET review_status=$1,admin_notes=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE id=$4 AND verification_status='verified' RETURNING id,verification_status,review_status,reviewed_at",[status,notes||null,req.user.id,req.params.id]);
   if(!r.rowCount) { const exists=await pool.query("SELECT id,verification_status FROM publisher_properties WHERE id=$1",[req.params.id]); if(!exists.rowCount) return json(res,{error:"Publisher property not found."},404); return json(res,{error:"Verify domain ownership before making a property review decision."},409); }
   return json(res,{property:r.rows[0],message:"Property review saved. Approval does not activate campaign traffic or integrations."});
  } catch(e) { return json(res,{error:"Publisher property review could not be saved."},503); }
 });

 app.get("/api/my/publisher-workspace",partnerAuth,async(req,res)=>{
  try {
   const a=await pool.query("SELECT id,application_reference,publisher_name,status FROM publisher_applications WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);
   if(!a.rowCount)return json(res,{application:null,access:{status:"not_applied",enabled:false},properties:[]});
   const appRow=a.rows[0];
   const [access,properties]=await Promise.all([
    pool.query("SELECT status,granted_at,admin_notes FROM publisher_workspace_access WHERE application_id=$1 AND member_id=$2",[appRow.id,req.user.id]),
    pool.query("SELECT id,property_name,property_url,verification_status,review_status,verified_at,admin_notes FROM publisher_properties WHERE application_id=$1 AND member_id=$2 ORDER BY created_at DESC",[appRow.id,req.user.id])
   ]);
   const grant=access.rows[0]||{status:"pending",granted_at:null,admin_notes:null};
   const eligible=appRow.status==="approved"&&properties.rows.some(p=>p.verification_status==="verified"&&p.review_status==="approved");
   const enabled=grant.status==="active"&&eligible;
   return json(res,{application:{reference:appRow.application_reference,name:appRow.publisher_name,status:appRow.status},access:{status:enabled?"active":grant.status==="active"?"checks_required":grant.status,enabled,granted_at:grant.granted_at,admin_notes:grant.admin_notes},properties:properties.rows,capabilities:{campaign_discovery:false,provider_integrations:false,tracking_links:false,settlements:false},message:enabled?"Publisher workspace access is enabled. Each campaign and integration still requires separate approval.":"Publisher access remains restricted until the application, at least one property and explicit workspace activation are approved."});
  } catch(e) { return json(res,{error:"Publisher workspace status is temporarily unavailable."},503); }
 });
 app.get("/api/admin/publisher/workspace-access",auth,admin,async(req,res)=>{
  try {
   const r=await pool.query("SELECT a.id AS application_id,a.member_id,a.application_reference,a.publisher_name,a.contact_email,a.status AS application_status,COALESCE(x.status,'pending') AS access_status,x.granted_at,x.admin_notes,COUNT(p.id)::int AS property_count,COUNT(p.id) FILTER(WHERE p.verification_status='verified' AND p.review_status='approved')::int AS approved_property_count FROM publisher_applications a LEFT JOIN publisher_workspace_access x ON x.application_id=a.id LEFT JOIN publisher_properties p ON p.application_id=a.id WHERE a.member_id IS NOT NULL GROUP BY a.id,x.status,x.granted_at,x.admin_notes ORDER BY a.updated_at DESC LIMIT 300");
   return json(res,{applications:r.rows});
  } catch(e) { return json(res,{error:"Publisher access review queue is temporarily unavailable."},503); }
 });
 app.patch("/api/admin/publisher/workspace-access/:applicationId",auth,admin,async(req,res)=>{
  try {
   const status=String(req.body?.status||"").trim(),notes=String(req.body?.adminNotes||"").trim();
   if(!["active","suspended","pending"].includes(status)||notes.length>3000)return json(res,{error:"Choose a valid workspace access status and keep notes under 3,000 characters."},400);
   const appRow=await pool.query("SELECT id,member_id,status FROM publisher_applications WHERE id=$1",[req.params.applicationId]);
   if(!appRow.rowCount)return json(res,{error:"Publisher application not found."},404);
   const a=appRow.rows[0];
   if(!a.member_id)return json(res,{error:"The publisher application must be linked to a verified WORKHUB account first."},409);
   if(status==="active"){
    if(a.status!=="approved")return json(res,{error:"Approve the publisher application before enabling workspace access."},409);
    const property=await pool.query("SELECT 1 FROM publisher_properties WHERE application_id=$1 AND member_id=$2 AND verification_status='verified' AND review_status='approved' LIMIT 1",[a.id,a.member_id]);
    if(!property.rowCount)return json(res,{error:"At least one DNS-verified and WORKHUB-approved property is required before enabling publisher access."},409);
   }
   const r=await pool.query("INSERT INTO publisher_workspace_access(application_id,member_id,status,granted_by,granted_at,admin_notes) VALUES($1,$2,$3,$4,CASE WHEN $3='active' THEN now() ELSE NULL END,$5) ON CONFLICT(application_id) DO UPDATE SET status=EXCLUDED.status,member_id=EXCLUDED.member_id,granted_by=EXCLUDED.granted_by,granted_at=CASE WHEN EXCLUDED.status='active' THEN now() ELSE publisher_workspace_access.granted_at END,admin_notes=EXCLUDED.admin_notes,updated_at=now() RETURNING application_id,status,granted_at,admin_notes",[a.id,a.member_id,status,req.user.id,notes||null]);
   return json(res,{access:r.rows[0],message:status==="active"?"Publisher workspace access enabled. Campaigns and integrations remain separately gated.":"Publisher workspace access status updated."});
  } catch(e) { return json(res,{error:"Publisher workspace access could not be updated."},503); }
 });


 app.get("/api/my/publisher-integration-requests",partnerAuth,async(req,res)=>{
  try{
   const r=await pool.query("SELECT r.id,r.integration_method,r.categories,r.traffic_details,r.technical_notes,r.status,r.admin_notes,r.created_at,r.updated_at,p.property_name,p.property_url FROM publisher_integration_requests r JOIN publisher_properties p ON p.id=r.property_id WHERE r.member_id=$1 ORDER BY r.created_at DESC LIMIT 100",[req.user.id]);
   return json(res,{requests:r.rows});
  }catch(e){return json(res,{error:"Integration requests are temporarily unavailable."},503);}
 });
 app.post("/api/my/publisher-integration-requests",partnerAuth,async(req,res)=>{
  try{
   const method=String(req.body?.integrationMethod||"").trim(),propertyId=String(req.body?.propertyId||"").trim();
   const allowed=["hosted_wall","webview","sdk","api_postback","multiple"];
   const clean=(v,max)=>String(v||"").trim().replace(/\\s+/g," ").slice(0,max);
   const traffic=clean(req.body?.trafficDetails,1200),notes=clean(req.body?.technicalNotes,1600);
   const allowedCategories=["surveys","games","apps","education","shopping","research","other"];
   const categories=Array.isArray(req.body?.categories)?[...new Set(req.body.categories.map(v=>String(v).trim()).filter(v=>allowedCategories.includes(v)))]:[];
   if(!allowed.includes(method)||!/^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(propertyId)||traffic.length<20||notes.length<20||!categories.length)
    return json(res,{error:"Choose an approved property, integration approach and opportunity categories, and provide meaningful traffic and technical details."},400);
   const appRow=await pool.query("SELECT a.id,a.status,x.status AS access_status FROM publisher_applications a JOIN publisher_workspace_access x ON x.application_id=a.id AND x.member_id=a.member_id WHERE a.member_id=$1 ORDER BY a.created_at DESC LIMIT 1",[req.user.id]);
   if(!appRow.rowCount||appRow.rows[0].status!=="approved"||appRow.rows[0].access_status!=="active")return json(res,{error:"An approved application and active Publisher workspace are required before requesting an integration review."},403);
   const property=await pool.query("SELECT id FROM publisher_properties WHERE id=$1 AND application_id=$2 AND member_id=$3 AND verification_status='verified' AND review_status='approved'",[propertyId,appRow.rows[0].id,req.user.id]);
   if(!property.rowCount)return json(res,{error:"Choose a property that has passed ownership verification and WORKHUB review."},403);
   const duplicate=await pool.query("SELECT id FROM publisher_integration_requests WHERE application_id=$1 AND property_id=$2 AND integration_method=$3 AND status IN ('requested','reviewing','approved') LIMIT 1",[appRow.rows[0].id,propertyId,method]);
   if(duplicate.rowCount)return json(res,{error:"An open or approved request already exists for this property and integration approach."},409);
   const r=await pool.query("INSERT INTO publisher_integration_requests(application_id,member_id,property_id,integration_method,categories,traffic_details,technical_notes) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,integration_method,categories,status,created_at",[appRow.rows[0].id,req.user.id,propertyId,method,categories,traffic,notes]);
   return json(res,{request:r.rows[0],message:"Your integration request has been submitted for a separate technical and compliance review. No provider connection or campaign traffic has been activated."},201);
  }catch(e){console.error("WORKHUB_PUBLISHER_INTEGRATION_REQUEST_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"The integration request could not be submitted right now."},503);}
 });
 app.get("/api/admin/publisher/integration-requests",auth,admin,async(req,res)=>{
  try{
   const r=await pool.query("SELECT r.id,r.application_id,r.member_id,r.integration_method,r.categories,r.traffic_details,r.technical_notes,r.status,r.admin_notes,r.created_at,a.application_reference,a.publisher_name,a.contact_email,p.property_name,p.property_url FROM publisher_integration_requests r JOIN publisher_applications a ON a.id=r.application_id JOIN publisher_properties p ON p.id=r.property_id ORDER BY r.created_at DESC LIMIT 300");
   return json(res,{requests:r.rows});
  }catch(e){return json(res,{error:"Integration review queue is temporarily unavailable."},503);}
 });
 app.patch("/api/admin/publisher/integration-requests/:id",auth,admin,async(req,res)=>{
  try{
   const status=String(req.body?.status||"").trim(),notes=String(req.body?.adminNotes||"").trim();
   if(!["reviewing","approved","rejected","suspended"].includes(status)||notes.length>3000)return json(res,{error:"Choose a valid integration review decision and keep notes under 3,000 characters."},400);
   const r=await pool.query("UPDATE publisher_integration_requests SET status=$1,admin_notes=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE id=$4 AND EXISTS(SELECT 1 FROM publisher_applications a JOIN publisher_workspace_access x ON x.application_id=a.id WHERE a.id=publisher_integration_requests.application_id AND a.status='approved' AND x.status='active') AND EXISTS(SELECT 1 FROM publisher_properties p WHERE p.id=publisher_integration_requests.property_id AND p.verification_status='verified' AND p.review_status='approved') RETURNING id,status,reviewed_at",[status,notes||null,req.user.id,req.params.id]);
   if(!r.rowCount)return json(res,{error:"Request not found or its application, workspace or property no longer meets approval requirements."},409);
   return json(res,{request:r.rows[0],message:"Integration request review saved. Approval does not activate a live provider connection; credentials, testing and separate activation approval are still required."});
  }catch(e){return json(res,{error:"Integration review could not be saved."},503);}
 });

 app.get("/api/admin/publisher/applications",auth,admin,async(req,res)=>{
  try{
   const r=await pool.query("SELECT id,application_reference,publisher_name,contact_name,contact_email,contact_phone,property_type,website_url,app_store_url,platform_details,integration_method,traffic_sources,target_countries,monthly_visits_range,audience_description,placement_description,incentive_traffic,privacy_policy_url,ownership_confirmed,status,admin_notes,created_at,updated_at FROM publisher_applications ORDER BY created_at DESC LIMIT 200");
   return json(res,{applications:r.rows});
  }catch(e){
   console.error("WORKHUB_PUBLISHER_QUEUE_FAILED",{code:e?.code||"UNKNOWN"});
   return json(res,{error:"Publisher applications are temporarily unavailable."},503);
  }
 });
 app.patch("/api/admin/publisher/applications/:id",auth,admin,async(req,res)=>{
  try{
   const status=String(req.body?.status||"").trim(),notes=String(req.body?.adminNotes||"").trim();
   if(!["received","reviewing","approved","declined"].includes(status)||notes.length>3000)return json(res,{error:"Choose a valid review status and keep notes under 3,000 characters."},400);
   const r=await pool.query("UPDATE publisher_applications SET status=$1,admin_notes=$2,updated_at=now() WHERE id=$3 RETURNING id,application_reference,status,updated_at",[status,notes||null,req.params.id]);
   if(!r.rowCount)return json(res,{error:"Publisher application not found."},404);
   return json(res,{application:r.rows[0],message:"Publisher application review saved. Approval does not yet enable campaign serving."});
  }catch(e){
   console.error("WORKHUB_PUBLISHER_REVIEW_FAILED",{code:e?.code||"UNKNOWN"});
   return json(res,{error:"Publisher application could not be updated."},503);
  }
 });




 app.post("/api/internal/publisher-placement-health/scan",async(req,res)=>{
  const got=String(req.get("x-workhub-cron-secret")||""),expected=String(process.env.WORKHUB_CRON_SECRET||"");
  if(!expected||got.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(got),Buffer.from(expected)))return json(res,{error:"Unauthorized scheduler request."},401);
  try{
   const result=await pool.query("SELECT p.id AS placement_id,p.placement_name,p.landing_url,p.status AS placement_status,pa.member_id,pa.status AS publisher_status,c.campaign_name,c.status AS campaign_status,c.placement_scope,c.traffic_policy,c.start_date,c.end_date,x.status AS access_status,pay.status AS payment_status,lc.status AS launch_status,(p.tracking_token_hash IS NOT NULL AND length(p.tracking_token_hash)>0) AS tracking_configured,ARRAY(SELECT pp.hostname FROM publisher_properties pp WHERE pp.application_id=pa.id AND pp.member_id=pa.member_id AND pp.verification_status='verified' AND pp.review_status='approved') AS approved_property_hosts,tp.status AS traffic_permission_status FROM publisher_campaign_placements p JOIN publisher_applications pa ON pa.id=p.publisher_application_id JOIN advertiser_campaigns c ON c.id=p.campaign_id LEFT JOIN publisher_workspace_access x ON x.application_id=pa.id AND x.member_id=pa.member_id LEFT JOIN advertiser_campaign_payments pay ON pay.id=c.payment_id LEFT JOIN campaign_launch_controls lc ON lc.campaign_id=c.id LEFT JOIN campaign_traffic_permissions tp ON tp.campaign_id=c.id ORDER BY p.created_at DESC LIMIT 500");
   let checked=0,unhealthy=0,notifications=0;const today=new Date().toISOString().slice(0,10);
   for(const row of result.rows){
    const issues=publisherPlacementIssueCodes(row,today),health=issues.length?"attention":"ready";
    const body=("Publisher placement needs attention: "+row.placement_name+" / "+row.campaign_name+". Open Publisher Analytics for details. Issues: "+issues.join(", ")).slice(0,500);
    const changed=await pool.query("WITH changed AS (INSERT INTO publisher_placement_health_state(placement_id,health_status,issue_codes,checked_at) VALUES($1,$2,$3::text[],now()) ON CONFLICT(placement_id) DO UPDATE SET health_status=EXCLUDED.health_status,issue_codes=EXCLUDED.issue_codes,checked_at=now() WHERE publisher_placement_health_state.health_status IS DISTINCT FROM EXCLUDED.health_status OR publisher_placement_health_state.issue_codes IS DISTINCT FROM EXCLUDED.issue_codes RETURNING placement_id,health_status) INSERT INTO user_notifications(recipient_member_id,title,body,category) SELECT $4,'Publisher placement needs attention',$5,'publisher_placement_health' FROM changed WHERE changed.health_status='attention' AND $4::uuid IS NOT NULL RETURNING id",[row.placement_id,health,issues,row.member_id,body]);
    checked++;if(issues.length)unhealthy++;if(changed.rowCount)notifications++;
   }
   return json(res,{checked,unhealthy,notifications,readOnly:true,financialBalancesChanged:false,message:"Notifications are sent only when a placement first becomes unhealthy or its issue list changes."});
  }catch(e){console.error("WORKHUB_PUBLISHER_PLACEMENT_HEALTH_SCAN_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Publisher placement health scan is temporarily unavailable."},503);}
 });
 app.get("/api/my/publisher-placement-health",partnerAuth,async(req,res)=>{
  try{
   const owner=await pool.query("SELECT a.id,a.status,x.status AS access_status,EXISTS(SELECT 1 FROM publisher_properties pp WHERE pp.application_id=a.id AND pp.member_id=a.member_id AND pp.verification_status='verified' AND pp.review_status='approved') AS has_approved_property FROM publisher_applications a LEFT JOIN publisher_workspace_access x ON x.application_id=a.id AND x.member_id=a.member_id WHERE a.member_id=$1 ORDER BY a.created_at DESC LIMIT 1",[req.user.id]);
   if(!owner.rowCount)return json(res,{error:"No publisher application is linked to this account."},404);
   const appRow=owner.rows[0];
   if(appRow.status!=="approved"||appRow.access_status!=="active"||!appRow.has_approved_property)return json(res,{error:"Placement health checks require an approved publisher application, approved property and active workspace access."},403);
   const result=await pool.query("SELECT p.placement_reference,p.placement_name,p.landing_url,p.status AS placement_status,c.campaign_name,c.status AS campaign_status,c.placement_scope,c.traffic_policy,c.start_date,c.end_date,pa.status AS publisher_status,x.status AS access_status,pay.status AS payment_status,lc.status AS launch_status,(p.tracking_token_hash IS NOT NULL AND length(p.tracking_token_hash)>0) AS tracking_configured,ARRAY(SELECT pp.hostname FROM publisher_properties pp WHERE pp.application_id=pa.id AND pp.member_id=pa.member_id AND pp.verification_status='verified' AND pp.review_status='approved') AS approved_property_hosts,tp.status AS traffic_permission_status FROM publisher_campaign_placements p JOIN publisher_applications pa ON pa.id=p.publisher_application_id JOIN advertiser_campaigns c ON c.id=p.campaign_id LEFT JOIN publisher_workspace_access x ON x.application_id=pa.id AND x.member_id=pa.member_id LEFT JOIN advertiser_campaign_payments pay ON pay.id=c.payment_id LEFT JOIN campaign_launch_controls lc ON lc.campaign_id=c.id LEFT JOIN campaign_traffic_permissions tp ON tp.campaign_id=c.id WHERE p.publisher_application_id=$1 ORDER BY p.created_at DESC LIMIT 300",[appRow.id]);
   const today=new Date().toISOString().slice(0,10);
   const placements=result.rows.map(row=>{
    const checks=[],add=(code,label,ok)=>checks.push({code,label,status:ok?"pass":"attention"});
    let host=null,urlValid=false,propertyMatch=false;
    try{const u=new URL(row.landing_url);host=u.hostname.toLowerCase().replace(/\.$/,"");urlValid=u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&host.includes(".")&&!net.isIP(host)&&!host.endsWith(".local")&&host!=="localhost";propertyMatch=(row.approved_property_hosts||[]).some(h=>host===String(h).toLowerCase()||host.endsWith("."+String(h).toLowerCase()));}catch{}
    add("placement_approved","Placement approved",row.placement_status==="approved");
    add("publisher_approved","Publisher application approved",row.publisher_status==="approved");
    add("workspace_active","Publisher workspace active",row.access_status==="active");
    add("destination_https","Destination is a valid public HTTPS URL",urlValid);
    add("property_match","Destination matches an approved publisher property",propertyMatch);
    add("tracking_configured","Tracking token configured",row.tracking_configured===true);
    add("campaign_approved","Campaign approved",row.campaign_status==="approved");
    add("publisher_scope","Campaign permits publisher placements",["publishers","both"].includes(row.placement_scope));
    add("campaign_dates","Campaign is within its scheduled dates",(!row.start_date||String(row.start_date).slice(0,10)<=today)&&(!row.end_date||String(row.end_date).slice(0,10)>=today));
    add("payment_funded","Campaign funding marked funded",row.payment_status==="funded");
    add("launch_live","Campaign launch control is live",row.launch_status==="live");
    if(["incentivized","both"].includes(row.traffic_policy))add("traffic_permission","Incentivized traffic has recorded approval",row.traffic_permission_status==="approved");
    const issues=checks.filter(c=>c.status!=="pass");
    return {placement_reference:row.placement_reference,placement_name:row.placement_name,campaign_name:row.campaign_name,placement_status:row.placement_status,landing_host:host,health:issues.length?"attention":"ready",checks,issue_count:issues.length};
   });
   return json(res,{placements,summary:{total:placements.length,ready:placements.filter(p=>p.health==="ready").length,attention:placements.filter(p=>p.health==="attention").length},readOnly:true,externalDestinationProbed:false,note:"These are configuration and approval checks only. WORKHUB does not send test traffic or request external destination pages, so this report does not claim live website uptime."});
  }catch(e){console.error("WORKHUB_PUBLISHER_PLACEMENT_HEALTH_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Placement health checks are temporarily unavailable."},503);}
 });

 app.get("/api/my/publisher-analytics",partnerAuth,async(req,res)=>{
  try{
   const a=await pool.query("SELECT a.id,a.application_reference,a.status,x.status AS access_status,EXISTS(SELECT 1 FROM publisher_properties p WHERE p.application_id=a.id AND p.member_id=a.member_id AND p.verification_status='verified' AND p.review_status='approved') AS has_approved_property FROM publisher_applications a LEFT JOIN publisher_workspace_access x ON x.application_id=a.id AND x.member_id=a.member_id WHERE a.member_id=$1 ORDER BY a.created_at DESC LIMIT 1",[req.user.id]);
   if(!a.rowCount)return json(res,{error:"No publisher application is linked to this account."},404);
   const appRow=a.rows[0];
   if(appRow.status!=="approved"||appRow.access_status!=="active"||!appRow.has_approved_property)return json(res,{error:"Publisher analytics become available after your application, property and workspace access are approved."},403);
   const summary=await pool.query("SELECT COUNT(DISTINCT cl.id)::int AS clicks,COUNT(DISTINCT cv.id)::int AS conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='pending')::int AS pending_conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='rejected')::int AS rejected_conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='reversed')::int AS reversed_conversions,COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_conversion_value_kes,COUNT(DISTINCT c.id)::int AS campaigns FROM publisher_campaign_placements p JOIN advertiser_campaigns c ON c.id=p.campaign_id LEFT JOIN campaign_clicks cl ON cl.placement_id=p.id LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id WHERE p.publisher_application_id=$1 AND p.status='approved'",[appRow.id]);
   const periods=await Promise.all([
    pool.query("SELECT date_trunc('day',cl.clicked_at)::date AS period_start,COUNT(DISTINCT cl.id)::int AS clicks,COUNT(DISTINCT cv.id)::int AS conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_value_kes FROM publisher_campaign_placements p JOIN campaign_clicks cl ON cl.placement_id=p.id LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id WHERE p.publisher_application_id=$1 AND p.status='approved' AND cl.clicked_at>=now()-interval '30 days' GROUP BY 1 ORDER BY 1",[appRow.id]),
    pool.query("SELECT date_trunc('week',cl.clicked_at)::date AS period_start,COUNT(DISTINCT cl.id)::int AS clicks,COUNT(DISTINCT cv.id)::int AS conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_value_kes FROM publisher_campaign_placements p JOIN campaign_clicks cl ON cl.placement_id=p.id LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id WHERE p.publisher_application_id=$1 AND p.status='approved' AND cl.clicked_at>=now()-interval '12 weeks' GROUP BY 1 ORDER BY 1",[appRow.id]),
    pool.query("SELECT date_trunc('month',cl.clicked_at)::date AS period_start,COUNT(DISTINCT cl.id)::int AS clicks,COUNT(DISTINCT cv.id)::int AS conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_value_kes FROM publisher_campaign_placements p JOIN campaign_clicks cl ON cl.placement_id=p.id LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id WHERE p.publisher_application_id=$1 AND p.status='approved' AND cl.clicked_at>=now()-interval '12 months' GROUP BY 1 ORDER BY 1",[appRow.id]),
    pool.query("SELECT c.campaign_reference,c.campaign_name,c.status,p.placement_reference,p.placement_name,p.status AS placement_status,COUNT(DISTINCT cl.id)::int AS clicks,COUNT(DISTINCT cv.id)::int AS conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='pending')::int AS pending_conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='rejected')::int AS rejected_conversions,COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='reversed')::int AS reversed_conversions,COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_value_kes FROM publisher_campaign_placements p JOIN advertiser_campaigns c ON c.id=p.campaign_id LEFT JOIN campaign_clicks cl ON cl.placement_id=p.id LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id WHERE p.publisher_application_id=$1 AND p.status='approved' GROUP BY c.id,p.id ORDER BY c.created_at DESC,p.created_at DESC",[appRow.id])
   ]);
   const s=summary.rows[0];
   return json(res,{application:{reference:appRow.application_reference},summary:{...s,conversion_rate_percent:Number(s.clicks)?Number((Number(s.conversions)/Number(s.clicks)*100).toFixed(2)):0},periods:{daily:periods[0].rows,weekly:periods[1].rows,monthly:periods[2].rows},campaigns:periods[3].rows,impressions:{tracked:false,value:null,note:"Impressions are not currently recorded by WORKHUB placement tracking."},definitions:{confirmed_value:"Confirmed conversion value for reporting only; it is not a payable balance or proof of settlement.",pending:"Pending conversions are not earned or payable until reviewed and confirmed.",windows:{daily:"Last 30 days",weekly:"Last 12 weeks",monthly:"Last 12 months"}}});
  }catch(e){console.error("WORKHUB_PUBLISHER_ANALYTICS_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Publisher analytics are temporarily unavailable."},503);}
 });

 app.get("/api/my/publisher-performance-report",partnerAuth,async(req,res)=>{
  const validDate=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+"T00:00:00.000Z"))&&new Date(value+"T00:00:00.000Z").toISOString().slice(0,10)===value;
  const today=new Date().toISOString().slice(0,10);
  const fromDate=req.query?.from||new Date(Date.parse(today+"T00:00:00.000Z")-29*86400000).toISOString().slice(0,10);
  const toDate=req.query?.to||today;
  if(!validDate(fromDate)||!validDate(toDate))return json(res,{error:"Use valid dates in YYYY-MM-DD format."},400);
  const days=(Date.parse(toDate+"T00:00:00.000Z")-Date.parse(fromDate+"T00:00:00.000Z"))/86400000;
  if(days<0||days>89)return json(res,{error:"Choose a chronological date range of up to 90 days."},400);
  try{
   const a=await pool.query("SELECT a.id,a.application_reference,a.status,x.status AS access_status,EXISTS(SELECT 1 FROM publisher_properties p WHERE p.application_id=a.id AND p.member_id=a.member_id AND p.verification_status='verified' AND p.review_status='approved') AS has_approved_property FROM publisher_applications a LEFT JOIN publisher_workspace_access x ON x.application_id=a.id AND x.member_id=a.member_id WHERE a.member_id=$1 ORDER BY a.created_at DESC LIMIT 1",[req.user.id]);
   if(!a.rowCount)return json(res,{error:"No publisher application is linked to this account."},404);
   const appRow=a.rows[0];
   if(appRow.status!=="approved"||appRow.access_status!=="active"||!appRow.has_approved_property)return json(res,{error:"Publisher reports require an approved application, active workspace and approved property."},403);
   const result=await pool.query(`
    SELECT c.campaign_name,p.placement_name,p.placement_reference,p.status AS placement_status,
     COUNT(DISTINCT cl.id)::int AS clicks,
     COUNT(DISTINCT cv.id)::int AS conversions_received,
     COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='confirmed')::int AS confirmed_conversions,
     COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='pending')::int AS pending_conversions,
     COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='rejected')::int AS rejected_conversions,
     COUNT(DISTINCT cv.id) FILTER(WHERE cv.status='reversed')::int AS reversed_conversions,
     COALESCE(SUM(cv.reward_amount_kes) FILTER(WHERE cv.status='confirmed'),0)::bigint AS confirmed_value_kes
    FROM publisher_campaign_placements p
    JOIN advertiser_campaigns c ON c.id=p.campaign_id
    LEFT JOIN campaign_clicks cl ON cl.placement_id=p.id
     AND cl.clicked_at >= $2::date AND cl.clicked_at < ($3::date + INTERVAL '1 day')
    LEFT JOIN campaign_conversions cv ON cv.click_id=cl.id AND cv.placement_id=p.id
    WHERE p.publisher_application_id=$1 AND p.status='approved'
    GROUP BY c.id,p.id ORDER BY c.campaign_name,p.placement_name LIMIT 500
   `,[appRow.id,fromDate,toDate]);
   const totals=result.rows.reduce((t,r)=>({clicks:t.clicks+Number(r.clicks||0),conversions_received:t.conversions_received+Number(r.conversions_received||0),confirmed_conversions:t.confirmed_conversions+Number(r.confirmed_conversions||0),pending_conversions:t.pending_conversions+Number(r.pending_conversions||0),rejected_conversions:t.rejected_conversions+Number(r.rejected_conversions||0),reversed_conversions:t.reversed_conversions+Number(r.reversed_conversions||0),confirmed_value_kes:t.confirmed_value_kes+Number(r.confirmed_value_kes||0)}),{clicks:0,conversions_received:0,confirmed_conversions:0,pending_conversions:0,rejected_conversions:0,reversed_conversions:0,confirmed_value_kes:0});
   return json(res,{period:{from:fromDate,to:toDate,maxDays:90},placements:result.rows,totals,impressions:{tracked:false,value:null},reportingOnly:true,financialBalancesChanged:false,note:"Confirmed conversion value is a reporting metric only, not a publisher payable, settlement instruction or member wallet credit."});
  }catch(e){console.error("WORKHUB_PUBLISHER_PERFORMANCE_REPORT_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Publisher performance report is temporarily unavailable."},503);}
 });

}
module.exports={ensurePublisherSchema,registerPublisherRoutes,publisherPlacementIssueCodes};
