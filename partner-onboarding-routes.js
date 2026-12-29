"use strict";
const crypto=require("crypto");
const bcrypt=require("bcryptjs");

function clean(value,max=500){return String(value??"").trim().replace(/\s+/g," ").slice(0,max);}
function validEmail(value){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)&&value.length<=254;}
function internationalPhone(countryCode,phone){
 const cc=String(countryCode||"").replace(/[^0-9]/g,"");
 let n=String(phone||"").replace(/[^0-9]/g,"");
 if(cc.length<1||cc.length>4)throw Error("Enter a valid international phone country code.");
 if((cc==="254"||cc==="44")&&n.startsWith("0"))n=n.slice(1);
 if(n.length<5||n.length>14||cc.length+n.length<8||cc.length+n.length>15)throw Error("Enter a valid international phone number (8–15 digits including country code).");
 if(cc==="254"&&(n.length!==9||!["7","1"].includes(n[0])))throw Error("Enter a valid Kenyan mobile number after +254.");
 return {phone:cc+n,countryCode:"+"+cc};
}
function validHttps(value){if(!value)return true;try{return new URL(value).protocol==="https:"&&new URL(value).hostname.includes(".");}catch{return false;}}
async function ensurePartnerEmailLinkSchema(pool){
 await pool.query(`CREATE TABLE IF NOT EXISTS partner_email_link_tokens (
  member_id uuid PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
 )`);
 await pool.query("CREATE INDEX IF NOT EXISTS partner_email_link_tokens_expiry_idx ON partner_email_link_tokens(expires_at)");
}
function registerPartnerOnboarding(app,{pool,tx,bcrypt:passwords=bcrypt,sendPartnerVerificationLink,authLimit,json,userById,tokenFor}){
 app.post("/api/partner/onboarding/register",authLimit,async(req,res)=>{
  try{
   const origin=req.get?.("origin");
   if(origin){let parsed;try{parsed=new URL(origin);}catch{return json(res,{error:"Request origin could not be verified."},403);}if(parsed.host!==req.get("host")||parsed.protocol!=="https:")return json(res,{error:"Request origin could not be verified."},403);}
   const b=req.body||{},a=b.application||{},identity=b.account||{};
   if(String(b.faxNumber||a.faxNumber||"").trim())return json(res,{message:"Thank you. Your application has been received for review."},202);
   const name=clean(identity.name,120),username=clean(identity.username,20).toLowerCase(),country=clean(identity.country,80),email=clean(identity.email,254).toLowerCase(),password=String(identity.password||""),confirm=String(identity.confirmPassword||""),kind=clean(b.applicationType,20);
   if(name.length<5||name.split(" ").length<2||!/^[A-Za-zÀ-ž .'-]+$/.test(name))return json(res,{error:"Enter your full name."},400);
   if(!/^[a-z0-9_]{3,20}$/.test(username))return json(res,{error:"Username must contain 3–20 letters, numbers or underscores."},400);
   if(!country||country.length>80||!validEmail(email)||password.length<10||password.length>100||password!==confirm)return json(res,{error:"Check your country, email and password (at least 10 characters; confirmation must match)."},400);
   if(identity.termsAccepted!==true||identity.privacyAccepted!==true)return json(res,{error:"Please accept the Terms and Privacy Policy."},400);
   const phone=internationalPhone(identity.countryCode,identity.phone);
   if(!["publisher","advertiser"].includes(kind))return json(res,{error:"Choose publisher or advertiser onboarding."},400);
   const contactName=clean(a.contactName||name,120),contactPhone=clean(a.phone||phone.phone,22);
   if(kind==="publisher"){
    const publisherName=clean(a.publisherName,140),propertyType=clean(a.propertyType,30),website=clean(a.websiteUrl,500),appStore=clean(a.appStoreUrl,500),platform=String(a.platformDetails||"").trim().slice(0,2000),integration=clean(a.integrationMethods,30),traffic=String(a.trafficSources||"").trim().slice(0,1500),countries=String(a.targetCountries||"").trim().slice(0,500),visits=clean(a.monthlyVisitsRange,30),audience=String(a.audienceDescription||"").trim().slice(0,2000),placement=String(a.placementDescription||"").trim().slice(0,2000),incentive=clean(a.incentiveTraffic,20),privacy=clean(a.privacyPolicyUrl,500);
    if(publisherName.length<2||contactName.length<2||!["website","mobile_app","website_and_app","other"].includes(propertyType)||(!website&&!appStore)||!validHttps(website)||!validHttps(appStore)||!validHttps(privacy)||platform.length<20||traffic.length<10||countries.length<2||!["under_1k","1k_10k","10k_50k","50k_250k","250k_plus","unknown"].includes(visits)||audience.length<20||placement.length<20||!["no","yes","not_sure"].includes(incentive)||!["","hosted_wall","webview","sdk","api_postback","multiple"].includes(integration)||a.ownershipConfirmed!==true||a.consent!==true)return json(res,{error:"Complete all required publisher property, audience, traffic, ownership and consent details."},400);
   }else{
    const business=clean(a.businessName,140),website=clean(a.businessWebsite,500),type=clean(a.campaignType,40),objective=String(a.objective||"").trim(),audience=String(a.audience||"").trim(),brief=String(a.brief||"").trim(),budget=Number(a.budgetKes),start=clean(a.startDate,10);
    if(business.length<2||contactName.length<2||!validHttps(website)||!["social_content","website_testing","app_testing","market_research","digital_research","other"].includes(type)||objective.length<10||objective.length>500||audience.length<5||audience.length>300||brief.length<80||brief.length>5000||!Number.isSafeInteger(budget)||budget<1000||budget>10000000||a.consent!==true)return json(res,{error:"Complete the required advertiser brief, budget and consent details."},400);
    if(start&&(!/^\d{4}-\d{2}-\d{2}$/.test(start)||Number.isNaN(Date.parse(start+"T00:00:00Z"))||new Date(start+"T00:00:00Z").toISOString().slice(0,10)!==start))return json(res,{error:"Enter a valid proposed start date."},400);
   }
   const duplicate=await pool.query("SELECT id,email,partner_only FROM members WHERE lower(email)=lower($1) OR phone=$2 OR lower(username)=lower($3) LIMIT 1",[email,phone.phone,username]);
   if(duplicate.rowCount){
    const existing=duplicate.rows[0],sameEmail=String(existing.email||"").toLowerCase()===email;
    if(sameEmail&&existing.partner_only===true){
     const application=kind==="publisher"
      ? await pool.query("SELECT id FROM publisher_applications WHERE member_id=$1 LIMIT 1",[existing.id])
      : await pool.query("SELECT id FROM advertiser_campaign_requests WHERE member_id=$1 LIMIT 1",[existing.id]);
     if(application.rowCount){
      try{await sendPartnerVerificationLink(existing.id,email,kind);return json(res,{verificationRequired:true,accountCreated:true,email,applicationType:kind,message:"Your application is already saved. A fresh secure dashboard access link has been sent to your email."},200);}
      catch(e){console.error("WORKHUB_PARTNER_VERIFICATION_RESEND_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{verificationRequired:true,accountCreated:true,email,applicationType:kind,message:"Your application is already saved, but the secure email could not be sent. Please try again shortly."},503);}
     }
    }
    return json(res,{error:"An account already uses this email, phone or username. Sign in to that account to apply for another partner role."},409);
   }
   const memberId=crypto.randomUUID(),hash=await passwords.hash(password,12),reference="WH-"+(kind==="publisher"?"PUB":"AD")+"-"+crypto.randomBytes(5).toString("hex").toUpperCase();
   await tx(async db=>{
    await db.query("INSERT INTO members(id,full_name,username,country,email,phone,password_hash,role,phone_country_code,terms_accepted_at,privacy_accepted_at,partner_only) VALUES($1,$2,$3,$4,$5,$6,$7,'worker',$8,now(),now(),true)",[memberId,name,username,country,email,phone.phone,hash,phone.countryCode]);
    if(kind==="publisher"){
     await db.query("INSERT INTO publisher_applications(member_id,application_reference,publisher_name,contact_name,contact_email,contact_phone,property_type,website_url,app_store_url,platform_details,integration_method,traffic_sources,target_countries,monthly_visits_range,audience_description,placement_description,incentive_traffic,privacy_policy_url,ownership_confirmed) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,true)",[memberId,reference,clean(a.publisherName,140),contactName,email,contactPhone,clean(a.propertyType,30),clean(a.websiteUrl,500)||null,clean(a.appStoreUrl,500)||null,String(a.platformDetails).trim(),clean(a.integrationMethods,30)||null,String(a.trafficSources).trim(),clean(a.targetCountries,500),clean(a.monthlyVisitsRange,30),String(a.audienceDescription).trim(),String(a.placementDescription).trim(),clean(a.incentiveTraffic,20),clean(a.privacyPolicyUrl,500)||null]);
    }else{
     await db.query("INSERT INTO advertiser_campaign_requests(member_id,request_reference,business_name,contact_name,contact_email,contact_phone,business_website,campaign_type,campaign_objective,target_audience,campaign_brief,proposed_budget_kes,target_start_date) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)",[memberId,reference,clean(a.businessName,140),contactName,email,contactPhone,clean(a.businessWebsite,500)||null,clean(a.campaignType,40),String(a.objective).trim(),String(a.audience).trim(),String(a.brief).trim(),Number(a.budgetKes),clean(a.startDate,10)||null]);
    }
   });
   try{await sendPartnerVerificationLink(memberId,email,kind);}catch(e){console.error("WORKHUB_PARTNER_VERIFICATION_SEND_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{verificationRequired:true,accountCreated:true,email,applicationType:kind,reference,message:"Your account and application were saved, but the secure verification link could not be sent. Please contact WORKHUB support for assistance."},503);}
   return json(res,{verificationRequired:true,email,applicationType:kind,reference,message:"Your application has been received. Check your email for a secure link to verify your address and access the Partner Centre. Application approval remains subject to manual review."},201);
  }catch(e){
   if(e.code==="23505")return json(res,{error:"An account or application already exists with these details. Sign in to your existing account or contact WORKHUB support."},409);
   console.error("WORKHUB_PARTNER_ONBOARDING_FAILED",{code:e?.code||"UNKNOWN"});
   return json(res,{error:e.message||"Partner onboarding could not be completed. Please try again."},400);
  }
 });
 app.post("/api/partner/onboarding/resend-link",authLimit,async(req,res)=>{
  const generic={message:"If a matching partner application exists, a fresh secure dashboard access link will be sent to its registered email address."};
  try{
   const email=clean(req.body?.email,254).toLowerCase(),kind=clean(req.body?.applicationType,20);
   if(!validEmail(email)||!["publisher","advertiser"].includes(kind))return json(res,generic,202);
   const found=kind==="publisher"
    ? await pool.query("SELECT m.id,m.email FROM members m JOIN publisher_applications a ON a.member_id=m.id WHERE lower(m.email)=lower($1) AND m.partner_only=true AND m.account_status='active' LIMIT 1",[email])
    : await pool.query("SELECT m.id,m.email FROM members m JOIN advertiser_campaign_requests a ON a.member_id=m.id WHERE lower(m.email)=lower($1) AND m.partner_only=true AND m.account_status='active' LIMIT 1",[email]);
   if(found.rowCount)await sendPartnerVerificationLink(found.rows[0].id,found.rows[0].email,kind);
   return json(res,generic,202);
  }catch(e){
   console.error("WORKHUB_PARTNER_ACCESS_RESEND_FAILED",{code:e?.code||"UNKNOWN"});
   return json(res,generic,202);
  }
 });
 app.post("/api/partner/onboarding/verify-link",authLimit,async(req,res)=>{
  try{
   const raw=String(req.body?.token||"").trim();
   if(!/^[a-f0-9]{64}$/.test(raw))return json(res,{error:"This verification link is invalid or has expired. Please contact WORKHUB support."},400);
   const tokenHash=crypto.createHash("sha256").update(raw).digest("hex");
   const verified=await tx(async db=>{
    const found=await db.query("SELECT member_id FROM partner_email_link_tokens WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() FOR UPDATE",[tokenHash]);
    if(!found.rowCount)return null;
    const memberId=found.rows[0].member_id;
    const member=await db.query("SELECT m.id,m.partner_only,m.account_status,(m.partner_only OR EXISTS(SELECT 1 FROM publisher_applications pa WHERE pa.member_id=m.id) OR EXISTS(SELECT 1 FROM advertiser_campaign_requests ar WHERE ar.member_id=m.id)) AS has_partner_access FROM members m WHERE m.id=$1 FOR UPDATE",[memberId]);
    if(!member.rowCount||member.rows[0].has_partner_access!==true||member.rows[0].account_status!=="active")return null;
    await db.query("UPDATE members SET email_verified_at=COALESCE(email_verified_at,now()),updated_at=now() WHERE id=$1",[memberId]);
    await db.query("UPDATE partner_email_link_tokens SET used_at=now() WHERE member_id=$1",[memberId]);
    return memberId;
   });
   if(!verified)return json(res,{error:"This verification link is invalid, expired or already used. Please contact WORKHUB support if you need help."},400);
   const user=await userById(verified);
   if(!user)return json(res,{error:"Your account could not be loaded. Please contact WORKHUB support."},503);
   return json(res,{token:tokenFor(user),user,message:"Email verified. Your Partner Centre is ready."});
  }catch(e){console.error("WORKHUB_PARTNER_LINK_VERIFY_FAILED",{code:e?.code||"UNKNOWN"});return json(res,{error:"Email verification could not be completed. Please try again."},500);}
 });

}
module.exports={registerPartnerOnboarding,ensurePartnerEmailLinkSchema,internationalPhone};
