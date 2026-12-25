const crypto=require("crypto");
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
}

function registerPublisherRoutes(app,{pool,auth,admin,json}){
 const submitLimit=rateLimit({windowMs:60*60*1000,limit:4,standardHeaders:true,legacyHeaders:false,message:{error:"Too many applications from this connection. Please try again later."}});
 app.post("/api/publisher/applications",submitLimit,async(req,res)=>{
  try{
   const origin=req.get("origin");
   if(origin){
    let parsed;
    try{parsed=new URL(origin);}catch{return json(res,{error:"Request origin could not be verified."},403);}
    if(parsed.host!==req.get("host")||parsed.protocol!=="https:")return json(res,{error:"Request origin could not be verified."},403);
   }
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
   if(phone&&!/^\+?[0-9 ()-]{8,22}$/.test(phone))return json(res,{error:"Enter a valid phone number or leave it blank."},400);
   if(!["website","mobile_app","website_and_app","other"].includes(propertyType))return json(res,{error:"Choose the type of publisher property."},400);
   if(!validHttps(website)||!validHttps(appStore)||!validHttps(privacy))return json(res,{error:"Website, app-store and privacy-policy links must use HTTPS."},400);
   if(!website&&!appStore)return json(res,{error:"Provide a live website, product page, app-store listing or demo URL for review."},400);
   if(platformDetails.length<20)return json(res,{error:"Describe your platform and where the offerwall or campaign would appear."},400);
   if(integrationMethod&&!["hosted_wall","webview","sdk","api_postback","multiple"].includes(integrationMethod))return json(res,{error:"Choose a valid integration preference or leave it as not sure."},400);
   if(traffic.length<10||countries.length<2||!["under_1k","1k_10k","10k_50k","50k_250k","250k_plus","unknown"].includes(visits)||audience.length<20||placement.length<20)return json(res,{error:"Complete the traffic sources, countries, audience and placement details."},400);
   if(!["no","yes","not_sure"].includes(incentive))return json(res,{error:"Tell us whether your traffic is incentivized."},400);
   if(!ownership||!consent)return json(res,{error:"Confirm property ownership and consent to application review."},400);
   const recent=await pool.query("SELECT 1 FROM publisher_applications WHERE lower(contact_email)=lower($1) AND created_at>now()-interval '24 hours' LIMIT 1",[email]);
   if(recent.rowCount)return json(res,{error:"An application from this email was already received in the last 24 hours."},409);
   const reference="WH-PUB-"+crypto.randomBytes(5).toString("hex").toUpperCase();
   await pool.query(
    "INSERT INTO publisher_applications(application_reference,publisher_name,contact_name,contact_email,contact_phone,property_type,website_url,app_store_url,platform_details,integration_method,traffic_sources,target_countries,monthly_visits_range,audience_description,placement_description,incentive_traffic,privacy_policy_url,ownership_confirmed) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,true)",
    [reference,publisherName,contactName,email,phone||null,propertyType,website||null,appStore||null,platformDetails,integrationMethod||null,traffic,countries,visits,audience,placement,incentive,privacy||null]
   );
   return json(res,{reference,message:"Your publisher application has been received for manual review. This does not create a publisher account or authorize campaign traffic."},201);
  }catch(e){
   console.error("WORKHUB_PUBLISHER_APPLICATION_FAILED",{code:e?.code||"UNKNOWN"});
   return json(res,{error:"We could not receive your application right now. Please try again later."},503);
  }
 });
 app.post("/api/my/publisher-application/link",auth,async(req,res)=>{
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
 app.get("/api/my/publisher-application",auth,async(req,res)=>{
  try{
   const r=await pool.query("SELECT application_reference,status,created_at,updated_at FROM publisher_applications WHERE member_id=$1 ORDER BY created_at DESC LIMIT 1",[req.user.id]);
   return json(res,{application:r.rows[0]||null});
  }catch(e){return json(res,{error:"Publisher application status is temporarily unavailable."},503);}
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
}

module.exports={ensurePublisherSchema,registerPublisherRoutes};
