const test=require("node:test");
const assert=require("node:assert/strict");
const {registerPublisherRoutes}=require("../publisher-routes");

function harness(pool,resolveTxt,sendPartnerVerificationLink){
 const routes={};
 const app={
  post:(path,...handlers)=>routes["POST "+path]=handlers,
  get:(path,...handlers)=>routes["GET "+path]=handlers,
  patch:(path,...handlers)=>routes["PATCH "+path]=handlers
 };
 const json=(res,data,status=200)=>{res.statusCode=status;res.body=data;return res;};
 const pass=(req,res,next)=>next();
 registerPublisherRoutes(app,{pool,auth:pass,admin:pass,json,resolveTxt,sendPartnerVerificationLink});
 return routes;
}
function response(){return{statusCode:200,body:null};}
function validBody(overrides={}){
 return{
  publisherName:"Example Media Ltd",contactName:"Alex Example",email:"publisher@example.com",
  propertyType:"website",websiteUrl:"https://example.com",appStoreUrl:"",
  trafficSources:"Organic search and direct visitors",targetCountries:"Kenya, Uganda",
  monthlyVisitsRange:"1k_10k",audienceDescription:"Adults interested in technology and online services.",
  placementDescription:"A clearly labelled offerwall page inside the signed-in member area.",
  platformDetails:"Android puzzle game with an offerwall entry in the in-game rewards menu.",
  integrationMethods:"sdk",
  incentiveTraffic:"yes",privacyPolicyUrl:"https://example.com/privacy",
  ownershipConfirmed:true,consent:true,...overrides
 };
}

test("publisher application rejects missing property and audience details",async()=>{
 const pool={query:async()=>{throw new Error("Database must not be called for invalid input");}};
 const routes=harness(pool),handler=routes["POST /api/publisher/applications"].at(-1),res=response();
 await handler({body:validBody({websiteUrl:"",appStoreUrl:"",audienceDescription:"short"}),user:{id:"member-1",email:"publisher@example.com"},get:()=>undefined},res);
 assert.equal(res.statusCode,400);
 assert.match(res.body.error,/website, product page, app-store listing or demo URL/i);
});

test("publisher application stores a review request without creating a publisher account",async()=>{
 const calls=[];
 const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith("SELECT 1"))return{rowCount:0,rows:[]};return{rowCount:1,rows:[]};}};
 const routes=harness(pool),handler=routes["POST /api/publisher/applications"].at(-1),res=response();
 await handler({body:validBody(),user:{id:"member-1",email:"publisher@example.com"},get:()=>undefined},res);
 assert.equal(res.statusCode,201);
 assert.match(res.body.reference,/^WH-PUB-/);
 assert.equal(calls.length,2);
 assert.equal(calls[0].params[0],"member-1");
 assert.match(calls[1].sql,/INSERT INTO publisher_applications\(member_id,/);
 assert.equal(calls[1].params[0],"member-1");
 assert.match(calls[1].sql,/INSERT INTO publisher_applications/);
 assert.doesNotMatch(calls[1].sql,/INSERT INTO publishers/i);
 assert.match(res.body.message,/manual review/i);
});


test("publisher application sends a secure dashboard access email after saving",async()=>{
 const calls=[],sent=[];
 const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith("SELECT 1"))return{rowCount:0,rows:[]};return{rowCount:1,rows:[]};}};
 const handler=harness(pool,undefined,async(id,email,kind)=>sent.push({id,email,kind}))["POST /api/publisher/applications"].at(-1),res=response();
 await handler({body:validBody(),user:{id:"member-1",email:"publisher@example.com"},get:()=>undefined},res);
 assert.equal(res.statusCode,201);assert.equal(res.body.emailDelivery,"sent");
 assert.deepEqual(sent,[{id:"member-1",email:"publisher@example.com",kind:"publisher"}]);
});
test("publisher application reports saved state when dashboard email delivery fails",async()=>{
 const pool={query:async(sql)=>sql.startsWith("SELECT 1")?{rowCount:0,rows:[]}:{rowCount:1,rows:[]};};
 const handler=harness(pool,undefined,async()=>{throw Error("mail unavailable");})["POST /api/publisher/applications"].at(-1),res=response();
 await handler({body:validBody(),user:{id:"member-1",email:"publisher@example.com"},get:()=>undefined},res);
 assert.equal(res.statusCode,503);assert.equal(res.body.applicationSaved,true);assert.equal(res.body.emailDelivery,"failed");
});
test("signed-in publisher can request a fresh dashboard access email for their own application",async()=>{
 const sent=[],pool={query:async()=>({rowCount:1,rows:[{contact_email:"publisher@example.com"}]})};
 const handler=harness(pool,undefined,async(id,email,kind)=>sent.push({id,email,kind}))["POST /api/my/publisher-application/send-access-link"].at(-1),res=response();
 await handler({user:{id:"member-1",email:"publisher@example.com"}},res);
 assert.equal(res.statusCode,200);assert.equal(sent.length,1);assert.equal(sent[0].kind,"publisher");
});
test("publisher application accepts a game or software product with a supported integration preference",async()=>{
 const calls=[];
 const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith("SELECT 1"))return{rowCount:0,rows:[]};return{rowCount:1,rows:[]};}};
 const body=validBody({propertyType:"other",websiteUrl:"https://studio.example/game",appStoreUrl:"https://store.example/game",platformDetails:"Cross-platform game for Android and desktop players. Offerwall appears in the rewards hub.",integrationMethods:"sdk"});
 const handler=harness(pool)["POST /api/publisher/applications"].at(-1),res=response();
 await handler({body,user:{id:"member-1",email:"publisher@example.com"},get:()=>undefined},res);
 assert.equal(res.statusCode,201);
 assert.match(calls[1].sql,/platform_details/);
 assert.match(calls[1].sql,/integration_method/);
 assert.equal(calls[1].params[9],body.platformDetails);
 assert.equal(calls[1].params[10],"sdk");
});

test("publisher schema adds platform and integration fields for existing applications",async()=>{
 const {ensurePublisherSchema}=require("../publisher-routes");
 const statements=[];
 await ensurePublisherSchema({query:async(sql)=>{statements.push(sql);return{rowCount:0,rows:[]};}});
 assert.ok(statements.some(sql=>sql.includes("ADD COLUMN IF NOT EXISTS platform_details")));
 assert.ok(statements.some(sql=>sql.includes("ADD COLUMN IF NOT EXISTS integration_method")));
});

test("publisher application blocks a recent duplicate contact email",async()=>{
 const pool={query:async()=>({rowCount:1,rows:[{exists:1}]})};
 const routes=harness(pool),handler=routes["POST /api/publisher/applications"].at(-1),res=response();
 await handler({body:validBody(),user:{id:"member-1",email:"publisher@example.com"},get:()=>undefined},res);
 assert.equal(res.statusCode,409);
});

test("admin publisher review updates application status only",async()=>{
 let sqlSeen="";
 const pool={query:async(sql)=>{sqlSeen=sql;return{rowCount:1,rows:[{id:"app-id",application_reference:"WH-PUB-ABC",status:"reviewing"}]};}};
 const routes=harness(pool),handler=routes["PATCH /api/admin/publisher/applications/:id"].at(-1),res=response();
 await handler({params:{id:"app-id"},body:{status:"reviewing",adminNotes:"Verify ownership."}},res);
 assert.equal(res.statusCode,200);
 assert.match(sqlSeen,/UPDATE publisher_applications/);
 assert.doesNotMatch(sqlSeen,/INSERT INTO publishers|publisher_payouts|campaign_placements/i);
});

test("verified member can link only the newest unlinked publisher application matching their email",async()=>{
 const calls=[];
 const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith("UPDATE publisher_applications"))return{rowCount:1,rows:[{application_reference:"WH-PUB-ABC",status:"received"}]};return{rowCount:0,rows:[]};}};
 const routes=harness(pool),handler=routes["POST /api/my/publisher-application/link"].at(-1),res=response();
 await handler({user:{id:"member-1",email:"verified@example.com"}},res);
 assert.equal(res.statusCode,200);
 assert.equal(calls[0].params[0],"member-1");
 assert.equal(calls[0].params[1],"verified@example.com");
 assert.match(calls[0].sql,/lower\(contact_email\)=lower\(\$2\)/);
 assert.match(calls[0].sql,/member_id IS NULL/);
 assert.match(calls[0].sql,/ORDER BY created_at DESC LIMIT 1/);
 assert.match(calls[0].sql,/NOT EXISTS \(SELECT 1 FROM publisher_applications WHERE member_id=\$1\)/);
});
test("publisher application status is scoped to the authenticated member",async()=>{
 let params;
 const pool={query:async(sql,p)=>{params=p;return{rowCount:0,rows:[]};}};
 const handler=harness(pool)["GET /api/my/publisher-application"].at(-1),res=response();
 await handler({user:{id:"member-2"}},res);
 assert.deepEqual(params,["member-2"]);
 assert.equal(res.body.application,null);
});

test("publisher linking schema enforces one linked application per member",async()=>{
 const {ensurePublisherSchema}=require("../publisher-routes");
 const statements=[];
 await ensurePublisherSchema({query:async(sql)=>{statements.push(sql);return{rowCount:0,rows:[]};}});
 assert.ok(statements.some(sql=>sql.includes("CREATE UNIQUE INDEX IF NOT EXISTS publisher_applications_one_per_member_idx")));
});

test("publisher property schema creates separate ownership and quality review states",async()=>{
 const {ensurePublisherSchema}=require("../publisher-routes"),statements=[];
 await ensurePublisherSchema({query:async sql=>{statements.push(sql);return{rowCount:0,rows:[]};}});
 assert.ok(statements.some(sql=>sql.includes("CREATE TABLE IF NOT EXISTS publisher_properties")));
 assert.ok(statements.some(sql=>sql.includes("verification_status")));
 assert.ok(statements.some(sql=>sql.includes("review_status")));
});
test("publisher cannot add a property before linking an application",async()=>{
 const pool={query:async()=>({rowCount:0,rows:[]})},routes=harness(pool),handler=routes["POST /api/my/publisher-properties"].at(-1),res=response();
 await handler({user:{id:"member-1"},body:{propertyName:"My site",propertyUrl:"https://example.com"}},res);
 assert.equal(res.statusCode,403);
});
test("publisher property creation rejects non-HTTPS and local or IP hosts",async()=>{
 const pool={query:async()=>{throw Error("Database should not be reached");}},handler=harness(pool)["POST /api/my/publisher-properties"].at(-1);
 for(const propertyUrl of ["http://example.com","https://127.0.0.1","https://localhost","https://user:pass@example.com","https://example.com:8443"]){
  const res=response();await handler({user:{id:"member-1"},body:{propertyName:"My site",propertyUrl}},res);assert.equal(res.statusCode,400,propertyUrl);
 }
});
test("publisher property is created with a unique DNS challenge for its linked application",async()=>{
 const calls=[];const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.includes("SELECT id,status FROM publisher_applications"))return{rowCount:1,rows:[{id:"app-1",status:"reviewing"}]};return{rowCount:1,rows:[{id:"property-1",property_name:"My site",property_url:"https://example.com/",hostname:"example.com",verification_status:"pending",review_status:"pending",verification_token:"secret-token"}]};}};
 const handler=harness(pool)["POST /api/my/publisher-properties"].at(-1),res=response();
 await handler({user:{id:"member-1"},body:{propertyName:"My site",propertyUrl:"https://example.com"}},res);
 assert.equal(res.statusCode,201);assert.equal(res.body.property.dns_record_name,"_workhub-verification.example.com");assert.match(res.body.property.dns_record_value,/^workhub-verification=[a-f0-9]{48}$/);assert.match(calls[1].sql,/INSERT INTO publisher_properties/);assert.deepEqual(calls[0].params,["member-1"]);
});
test("publisher ownership verification checks exact DNS TXT challenge and scopes by member",async()=>{
 const calls=[];const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith("SELECT id,hostname"))return{rowCount:1,rows:[{id:"property-1",hostname:"example.com",verification_token:"abc123",verification_status:"pending",review_status:"pending"}]};return{rowCount:1,rows:[{id:"property-1",verification_status:"verified",review_status:"pending"}]};}};
 const resolveTxt=async host=>{assert.equal(host,"_workhub-verification.example.com");return [["workhub-verification=abc123"]];};
 const handler=harness(pool,resolveTxt)["POST /api/my/publisher-properties/:id/verify"].at(-1),res=response();
 await handler({params:{id:"property-1"},user:{id:"member-9"}},res);
 assert.equal(res.statusCode,200);assert.equal(res.body.property.verification_status,"verified");assert.deepEqual(calls[0].params,["property-1","member-9"]);assert.match(calls[1].sql,/verification_status='verified'/);
});
test("publisher ownership verification rejects missing DNS TXT challenge",async()=>{
 const pool={query:async()=>({rowCount:1,rows:[{id:"property-1",hostname:"example.com",verification_token:"abc123",verification_status:"pending",review_status:"pending"}]})};
 const handler=harness(pool,async()=>[] )["POST /api/my/publisher-properties/:id/verify"].at(-1),res=response();
 await handler({params:{id:"property-1"},user:{id:"member-9"}},res);
 assert.equal(res.statusCode,422);assert.equal(res.body.verified,false);
});
test("admin cannot approve a property before DNS ownership is verified",async()=>{
 const pool={query:async(sql)=>sql.startsWith("UPDATE publisher_properties")?{rowCount:0,rows:[]}:{rowCount:1,rows:[{id:"property-1",verification_status:"pending"}]}};
 const handler=harness(pool)["PATCH /api/admin/publisher/properties/:id"].at(-1),res=response();
 await handler({params:{id:"property-1"},user:{id:"admin-1"},body:{status:"approved"}},res);
 assert.equal(res.statusCode,409);assert.match(res.body.error,/Verify domain ownership/);
});

test("publisher schema creates explicit workspace access grants",async()=>{
 const {ensurePublisherSchema}=require("../publisher-routes"),statements=[];
 await ensurePublisherSchema({query:async sql=>{statements.push(sql);return{rowCount:0,rows:[]};}});
 assert.ok(statements.some(sql=>sql.includes("CREATE TABLE IF NOT EXISTS publisher_workspace_access")));
 assert.ok(statements.some(sql=>sql.includes("publisher_workspace_access_member_status_idx")));
});
test("publisher workspace access requires approved application and approved DNS-verified property",async()=>{
 const calls=[],pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith("SELECT id,member_id,status FROM publisher_applications"))return{rowCount:1,rows:[{id:"app-1",member_id:"member-1",status:"approved"}]};if(sql.startsWith("SELECT 1 FROM publisher_properties"))return{rowCount:1,rows:[{exists:1}]};return{rowCount:1,rows:[{application_id:"app-1",status:"active"}]};}};
 const handler=harness(pool)["PATCH /api/admin/publisher/workspace-access/:applicationId"].at(-1),res=response();
 await handler({params:{applicationId:"app-1"},user:{id:"admin-1"},body:{status:"active"}},res);
 assert.equal(res.statusCode,200);assert.equal(res.body.access.status,"active");
 assert.match(calls[1].sql,/verification_status='verified' AND review_status='approved'/);
 assert.match(calls[2].sql,/INSERT INTO publisher_workspace_access/);
});
test("publisher workspace access cannot be activated while application is unapproved",async()=>{
 const pool={query:async()=>({rowCount:1,rows:[{id:"app-1",member_id:"member-1",status:"reviewing"}]})};
 const handler=harness(pool)["PATCH /api/admin/publisher/workspace-access/:applicationId"].at(-1),res=response();
 await handler({params:{applicationId:"app-1"},user:{id:"admin-1"},body:{status:"active"}},res);
 assert.equal(res.statusCode,409);assert.match(res.body.error,/Approve the publisher application/);
});
test("publisher workspace access cannot be activated without an approved verified property",async()=>{
 let calls=0;const pool={query:async()=>{calls++;return calls===1?{rowCount:1,rows:[{id:"app-1",member_id:"member-1",status:"approved"}]}:{rowCount:0,rows:[]};}};
 const handler=harness(pool)["PATCH /api/admin/publisher/workspace-access/:applicationId"].at(-1),res=response();
 await handler({params:{applicationId:"app-1"},user:{id:"admin-1"},body:{status:"active"}},res);
 assert.equal(res.statusCode,409);assert.match(res.body.error,/DNS-verified and WORKHUB-approved property/);
});
test("publisher workspace status derives access from the grant and current approval states",async()=>{
 const pool={query:async(sql)=>{if(sql.includes("FROM publisher_applications"))return{rowCount:1,rows:[{id:"app-1",application_reference:"WH-PUB-ABC",publisher_name:"Example",status:"approved"}]};if(sql.includes("FROM publisher_workspace_access"))return{rowCount:1,rows:[{status:"active"}]};return{rowCount:1,rows:[{id:"property-1",property_name:"Example site",verification_status:"verified",review_status:"approved"}]};}};
 const handler=harness(pool)["GET /api/my/publisher-workspace"].at(-1),res=response();
 await handler({user:{id:"member-1"}},res);
 assert.equal(res.statusCode,200);assert.equal(res.body.access.enabled,true);assert.equal(res.body.capabilities.provider_integrations,false);
});
test("publisher workspace access is not enabled when approved property is no longer eligible",async()=>{
 const pool={query:async(sql)=>{if(sql.includes("FROM publisher_applications"))return{rowCount:1,rows:[{id:"app-1",application_reference:"WH-PUB-ABC",publisher_name:"Example",status:"approved"}]};if(sql.includes("FROM publisher_workspace_access"))return{rowCount:1,rows:[{status:"active"}]};return{rowCount:1,rows:[{id:"property-1",property_name:"Example site",verification_status:"verified",review_status:"suspended"}]};}};
 const handler=harness(pool)["GET /api/my/publisher-workspace"].at(-1),res=response();
 await handler({user:{id:"member-1"}},res);
 assert.equal(res.body.access.enabled,false);assert.equal(res.body.access.status,"checks_required");
});

test("publisher analytics are scoped to the authenticated approved publisher and include daily weekly monthly periods",async()=>{
 const calls=[];const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.includes("FROM publisher_applications a LEFT JOIN publisher_workspace_access"))return{rowCount:1,rows:[{id:"app-1",application_reference:"WH-PUB-1",status:"approved",access_status:"active",has_approved_property:true}]};if(sql.includes("COUNT(DISTINCT cl.id)::int AS clicks"))return{rowCount:1,rows:[{clicks:10,conversions:3,pending_conversions:1,confirmed_conversions:2,rejected_conversions:0,reversed_conversions:0,confirmed_conversion_value_kes:"200",campaigns:1}]};return{rowCount:1,rows:[{period_start:"2026-12-01",clicks:2,conversions:1,confirmed_conversions:1,confirmed_value_kes:"100"}]};}};
 const handler=harness(pool)["GET /api/my/publisher-analytics"].at(-1),res=response();
 await handler({user:{id:"member-7"}},res);
 assert.equal(res.statusCode,200);assert.equal(res.body.summary.confirmed_conversion_value_kes,"200");assert.deepEqual(Object.keys(res.body.periods),["daily","weekly","monthly"]);assert.equal(calls[0].params[0],"member-7");assert.ok(calls.some(x=>x.sql.includes("interval '30 days'")));assert.ok(calls.some(x=>x.sql.includes("interval '12 weeks'")));assert.ok(calls.some(x=>x.sql.includes("interval '12 months'")));assert.match(res.body.definitions.confirmed_value,/not a payable balance/);
});
test("publisher analytics deny access before publisher and property approvals",async()=>{
 const pool={query:async()=>({rowCount:1,rows:[{id:"app-1",status:"approved",access_status:"active",has_approved_property:false}]})};
 const handler=harness(pool)["GET /api/my/publisher-analytics"].at(-1),res=response();
 await handler({user:{id:"member-8"}},res);
 assert.equal(res.statusCode,403);
});

test("publisher integration request schema stores separate review status and member ownership",async()=>{
 const {ensurePublisherSchema}=require("../publisher-routes"),statements=[];
 await ensurePublisherSchema({query:async sql=>{statements.push(sql);return{rowCount:0,rows:[]};}});
 assert.ok(statements.some(sql=>sql.includes("CREATE TABLE IF NOT EXISTS publisher_integration_requests")));
 assert.ok(statements.some(sql=>sql.includes("publisher_integration_requests_review_idx")));
});
test("publisher integration request requires active workspace and approved property",async()=>{
 const calls=[],pool={query:async(sql,params)=>{
  calls.push({sql,params});
  if(sql.includes("FROM publisher_applications a JOIN publisher_workspace_access"))return{rowCount:1,rows:[{id:"app-1",status:"approved",access_status:"active"}]};
  if(sql.includes("FROM publisher_properties WHERE id=$1"))return{rowCount:1,rows:[{id:"property-1"}]};
  if(sql.includes("FROM publisher_integration_requests WHERE application_id"))return{rowCount:0,rows:[]};
  return{rowCount:1,rows:[{id:"request-1",integration_method:"sdk",categories:["games"],status:"requested"}]};
 }};
 const handler=harness(pool)["POST /api/my/publisher-integration-requests"].at(-1),res=response();
 await handler({user:{id:"member-1"},body:{propertyId:"11111111-1111-4111-8111-111111111111",integrationMethod:"sdk",categories:["games"],trafficDetails:"Organic search and direct returning visitors.",technicalNotes:"We need an SDK integration with server-side conversion validation."}},res);
 assert.equal(res.statusCode,201);assert.match(calls[1].sql,/verification_status='verified' AND review_status='approved'/);assert.match(calls[3].sql,/INSERT INTO publisher_integration_requests/);
});
test("publisher integration request rejects unapproved workspace before creating a request",async()=>{
 const pool={query:async()=>({rowCount:1,rows:[{id:"app-1",status:"approved",access_status:"suspended"}]})};
 const handler=harness(pool)["POST /api/my/publisher-integration-requests"].at(-1),res=response();
 await handler({user:{id:"member-1"},body:{propertyId:"11111111-1111-4111-8111-111111111111",integrationMethod:"sdk",categories:["games"],trafficDetails:"Organic traffic from returning visitors.",technicalNotes:"Need SDK and callback integration."}},res);
 assert.equal(res.statusCode,403);
});
test("publisher integration request admin approval is separate from provider activation",async()=>{
 const pool={query:async sql=>({rowCount:1,rows:[{id:"request-1",status:"approved"}]})};
 const handler=harness(pool)["PATCH /api/admin/publisher/integration-requests/:id"].at(-1),res=response();
 await handler({params:{id:"request-1"},user:{id:"admin-1"},body:{status:"approved",adminNotes:"Technical review passed; activation checks remain."}},res);
 assert.equal(res.statusCode,200);assert.match(res.body.message,/does not activate a live provider connection/);
});

test("publisher application refuses a contact email different from the authenticated account",async()=>{
 const pool={query:async()=>{throw new Error("Database must not be called");}};
 const handler=harness(pool)["POST /api/publisher/applications"].at(-1),res=response();
 await handler({body:validBody({email:"someone-else@example.com"}),user:{id:"member-1",email:"publisher@example.com"},get:()=>undefined},res);
 assert.equal(res.statusCode,403);
});
