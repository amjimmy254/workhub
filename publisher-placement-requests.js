const rateLimit=require("express-rate-limit");

async function ensurePublisherPlacementRequestSchema(pool){
 await pool.query(`
  CREATE TABLE IF NOT EXISTS publisher_placement_requests(
   id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
   application_id uuid NOT NULL REFERENCES publisher_applications(id) ON DELETE RESTRICT,
   member_id uuid NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
   property_id uuid NOT NULL REFERENCES publisher_properties(id) ON DELETE RESTRICT,
   campaign_id uuid NOT NULL REFERENCES advertiser_campaigns(id) ON DELETE RESTRICT,
   placement_name text NOT NULL,
   placement_description text NOT NULL,
   proposed_landing_url text NOT NULL,
   status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','reviewing','approved','rejected','suspended')),
   admin_notes text,
   reviewed_by uuid REFERENCES members(id) ON DELETE SET NULL,
   reviewed_at timestamptz,
   created_at timestamptz NOT NULL DEFAULT now(),
   updated_at timestamptz NOT NULL DEFAULT now()
  )
 `);
 await pool.query("CREATE INDEX IF NOT EXISTS publisher_placement_requests_member_idx ON publisher_placement_requests(member_id,created_at DESC)");
 await pool.query("CREATE INDEX IF NOT EXISTS publisher_placement_requests_review_idx ON publisher_placement_requests(status,created_at DESC)");
 await pool.query("CREATE UNIQUE INDEX IF NOT EXISTS publisher_placement_requests_open_unique_idx ON publisher_placement_requests(application_id,property_id,campaign_id) WHERE status IN ('requested','reviewing','approved')");
}

function registerPublisherPlacementRequestRoutes(app,{pool,auth,partnerAuth=auth,admin,json}){
 const limit=rateLimit({windowMs:60*60*1000,limit:10,standardHeaders:true,legacyHeaders:false});
 app.get("/api/my/publisher-placement-campaigns",partnerAuth,async(req,res)=>{
  try{
   const access=await pool.query("SELECT 1 FROM publisher_applications a JOIN publisher_workspace_access x ON x.application_id=a.id AND x.member_id=a.member_id WHERE a.member_id=$1 AND a.status='approved' AND x.status='active' AND EXISTS(SELECT 1 FROM publisher_properties p WHERE p.application_id=a.id AND p.member_id=a.member_id AND p.verification_status='verified' AND p.review_status='approved') LIMIT 1",[req.user.id]);
   if(!access.rowCount)return json(res,{campaigns:[]});
   const r=await pool.query("SELECT c.id,c.campaign_reference,c.campaign_name,c.campaign_model,c.conversion_event,c.target_countries,c.start_date,c.end_date FROM advertiser_campaigns c JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0) FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes WHERE c.status='approved' AND c.placement_scope IN ('publishers','both') AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE) AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE) ORDER BY c.created_at DESC LIMIT 100");
   return json(res,{campaigns:r.rows});
  }catch(e){return json(res,{error:"Eligible campaigns are temporarily unavailable."},503);}
 });
 app.get("/api/my/publisher-placement-requests",partnerAuth,async(req,res)=>{
  try{
   const r=await pool.query("SELECT q.id,q.placement_name,q.placement_description,q.proposed_landing_url,q.status,q.admin_notes,q.created_at,q.updated_at,p.property_name,c.campaign_reference,c.campaign_name FROM publisher_placement_requests q JOIN publisher_properties p ON p.id=q.property_id JOIN advertiser_campaigns c ON c.id=q.campaign_id WHERE q.member_id=$1 ORDER BY q.created_at DESC LIMIT 100",[req.user.id]);
   return json(res,{requests:r.rows});
  }catch(e){return json(res,{error:"Placement requests are temporarily unavailable."},503);}
 });
 app.post("/api/my/publisher-placement-requests",partnerAuth,limit,async(req,res)=>{
  try{
   const origin=typeof req.get==="function"?req.get("origin"):undefined;
   if(origin){let parsedOrigin;try{parsedOrigin=new URL(origin);}catch{return json(res,{error:"Request origin could not be verified."},403);}if(parsedOrigin.host!==(typeof req.get==="function"?req.get("host"):"")||parsedOrigin.protocol!=="https:")return json(res,{error:"Request origin could not be verified."},403);}
   const campaignId=String(req.body?.campaignId||"").trim(),propertyId=String(req.body?.propertyId||"").trim();
   const name=String(req.body?.placementName||"").trim().replace(/\\s+/g," ").slice(0,120);
   const description=String(req.body?.placementDescription||"").trim().slice(0,1600);
   const landing=String(req.body?.landingUrl||"").trim().slice(0,500);
   if(!/^[0-9a-f-]{36}$/i.test(campaignId)||!/^[0-9a-f-]{36}$/i.test(propertyId)||name.length<3||description.length<30)return json(res,{error:"Choose an eligible campaign and approved property, and describe the proposed placement."},400);
   let url;try{url=new URL(landing);}catch{return json(res,{error:"Enter a valid HTTPS destination URL."},400);}
   if(url.protocol!=="https:"||!url.hostname.includes(".")||url.username||url.password||url.port)return json(res,{error:"The destination must be a public HTTPS URL without credentials or a custom port."},400);
   const owner=await pool.query("SELECT a.id,a.status,x.status AS access_status FROM publisher_applications a JOIN publisher_workspace_access x ON x.application_id=a.id AND x.member_id=a.member_id WHERE a.member_id=$1 ORDER BY a.created_at DESC LIMIT 1",[req.user.id]);
   if(!owner.rowCount||owner.rows[0].status!=="approved"||owner.rows[0].access_status!=="active")return json(res,{error:"An approved application and active Publisher workspace are required."},403);
   const property=await pool.query("SELECT id,hostname FROM publisher_properties WHERE id=$1 AND application_id=$2 AND member_id=$3 AND verification_status='verified' AND review_status='approved'",[propertyId,owner.rows[0].id,req.user.id]);
   if(!property.rowCount)return json(res,{error:"Choose a property that has passed ownership verification and WORKHUB review."},403);
   const propertyHost=String(property.rows[0].hostname||"").toLowerCase();
   if(url.hostname.toLowerCase()!==propertyHost&&!url.hostname.toLowerCase().endsWith("."+propertyHost))return json(res,{error:"The destination must use the verified publisher domain or one of its subdomains."},400);
   const campaign=await pool.query("SELECT c.id,c.campaign_reference FROM advertiser_campaigns c JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0) FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes WHERE c.id=$1 AND c.status='approved' AND c.placement_scope IN ('publishers','both') AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE) AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)",[campaignId]);
   if(!campaign.rowCount)return json(res,{error:"This campaign is not currently eligible for publisher placement requests."},409);
   const r=await pool.query("INSERT INTO publisher_placement_requests(application_id,member_id,property_id,campaign_id,placement_name,placement_description,proposed_landing_url) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,status,created_at",[owner.rows[0].id,req.user.id,propertyId,campaignId,name,description,url.toString()]);
   return json(res,{request:r.rows[0],message:"Placement request submitted for review. Approval does not create a tracking link or activate traffic; WORKHUB must separately create and approve the placement."},201);
  }catch(e){
   if(e?.code==="23505")return json(res,{error:"A request for this campaign and property is already open or approved."},409);
   console.error("WORKHUB_PUBLISHER_PLACEMENT_REQUEST_FAILED",{code:e?.code||"UNKNOWN"});
   return json(res,{error:"The placement request could not be submitted."},503);
  }
 });
 app.get("/api/admin/publisher/placement-requests",auth,admin,async(req,res)=>{
  try{
   const r=await pool.query("SELECT q.id,q.application_id,q.member_id,q.placement_name,q.placement_description,q.proposed_landing_url,q.status,q.admin_notes,q.created_at,a.application_reference,a.publisher_name,a.contact_email,p.property_name,p.property_url,c.campaign_reference,c.campaign_name FROM publisher_placement_requests q JOIN publisher_applications a ON a.id=q.application_id JOIN publisher_properties p ON p.id=q.property_id JOIN advertiser_campaigns c ON c.id=q.campaign_id ORDER BY q.created_at DESC LIMIT 300");
   return json(res,{requests:r.rows});
  }catch(e){return json(res,{error:"Placement request review queue is temporarily unavailable."},503);}
 });
 app.patch("/api/admin/publisher/placement-requests/:id",auth,admin,async(req,res)=>{
  const status=String(req.body?.status||"").trim(),notes=String(req.body?.adminNotes||"").trim();
  if(!["reviewing","approved","rejected","suspended"].includes(status)||notes.length>3000)return json(res,{error:"Choose a valid review decision and keep notes under 3,000 characters."},400);
  try{
   const r=await pool.query("UPDATE publisher_placement_requests q SET status=$1,admin_notes=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE q.id=$4 AND EXISTS(SELECT 1 FROM publisher_applications a JOIN publisher_workspace_access x ON x.application_id=a.id AND x.member_id=a.member_id JOIN publisher_properties p ON p.application_id=a.id WHERE a.id=q.application_id AND a.status='approved' AND x.status='active' AND p.id=q.property_id AND p.verification_status='verified' AND p.review_status='approved') AND EXISTS(SELECT 1 FROM advertiser_campaigns c JOIN campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live' AND lc.reserved_budget_kes>=c.budget_kes AND (SELECT COALESCE(SUM(CASE WHEN j.journal_type='campaign_reserve' THEN j.amount_kes WHEN j.journal_type='campaign_release' THEN -j.amount_kes ELSE 0 END),0) FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted')>=c.budget_kes WHERE c.id=q.campaign_id AND c.status='approved' AND c.placement_scope IN ('publishers','both') AND (c.start_date IS NULL OR c.start_date<=CURRENT_DATE) AND (c.end_date IS NULL OR c.end_date>=CURRENT_DATE)) RETURNING q.id,q.status,q.reviewed_at",[status,notes||null,req.user.id,req.params.id]);
   if(!r.rowCount)return json(res,{error:"Request not found or its publisher, property or campaign is no longer eligible."},409);
   await pool.query("INSERT INTO admin_audit_logs(admin_member_id,action,target_type,target_id,details) VALUES($1,$2,'publisher_placement_request',$3,$4::jsonb)",[req.user.id,"publisher_placement_request_"+status,req.params.id,JSON.stringify({status,notes:notes||null})]);
   return json(res,{request:r.rows[0],message:"Review saved. A separate tracking placement must still be created and approved before traffic can run."});
  }catch(e){return json(res,{error:"Placement request review could not be saved."},503);}
 });
}

module.exports={ensurePublisherPlacementRequestSchema,registerPublisherPlacementRequestRoutes};
