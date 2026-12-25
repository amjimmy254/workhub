const test=require("node:test");
const assert=require("node:assert/strict");
const {registerPublisherRoutes}=require("../publisher-routes");

function harness(pool){
 const routes={};
 const app={
  post:(path,...handlers)=>routes["POST "+path]=handlers,
  get:(path,...handlers)=>routes["GET "+path]=handlers,
  patch:(path,...handlers)=>routes["PATCH "+path]=handlers
 };
 const json=(res,data,status=200)=>{res.statusCode=status;res.body=data;return res;};
 const pass=(req,res,next)=>next();
 registerPublisherRoutes(app,{pool,auth:pass,admin:pass,json});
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
 await handler({body:validBody({websiteUrl:"",appStoreUrl:"",audienceDescription:"short"}),get:()=>undefined},res);
 assert.equal(res.statusCode,400);
 assert.match(res.body.error,/website, product page, app-store listing or demo URL/i);
});

test("publisher application stores a review request without creating a publisher account",async()=>{
 const calls=[];
 const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith("SELECT 1"))return{rowCount:0,rows:[]};return{rowCount:1,rows:[]};}};
 const routes=harness(pool),handler=routes["POST /api/publisher/applications"].at(-1),res=response();
 await handler({body:validBody(),get:()=>undefined},res);
 assert.equal(res.statusCode,201);
 assert.match(res.body.reference,/^WH-PUB-/);
 assert.equal(calls.length,2);
 assert.match(calls[1].sql,/INSERT INTO publisher_applications/);
 assert.doesNotMatch(calls[1].sql,/INSERT INTO publishers/i);
 assert.match(res.body.message,/manual review/i);
});


test("publisher application accepts a game or software product with a supported integration preference",async()=>{
 const calls=[];
 const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith("SELECT 1"))return{rowCount:0,rows:[]};return{rowCount:1,rows:[]};}};
 const body=validBody({propertyType:"other",websiteUrl:"https://studio.example/game",appStoreUrl:"https://store.example/game",platformDetails:"Cross-platform game for Android and desktop players. Offerwall appears in the rewards hub.",integrationMethods:"sdk"});
 const handler=harness(pool)["POST /api/publisher/applications"].at(-1),res=response();
 await handler({body,get:()=>undefined},res);
 assert.equal(res.statusCode,201);
 assert.match(calls[1].sql,/platform_details/);
 assert.match(calls[1].sql,/integration_method/);
 assert.equal(calls[1].params[8],body.platformDetails);
 assert.equal(calls[1].params[9],"sdk");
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
 await handler({body:validBody(),get:()=>undefined},res);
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
