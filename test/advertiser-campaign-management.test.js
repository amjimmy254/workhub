const fs=require("node:fs");
const test=require("node:test");
const assert=require("node:assert/strict");
const {registerAdvertisers}=require("../advertiser-routes");

function harness(pool){
 const routes={};
 const app={
  post:(path,...handlers)=>routes["POST "+path]=handlers,
  get:(path,...handlers)=>routes["GET "+path]=handlers,
  patch:(path,...handlers)=>routes["PATCH "+path]=handlers
 };
 const json=(res,data,status=200)=>{res.statusCode=status;res.body=data;return res;};
 const pass=(req,res,next)=>next();
 registerAdvertisers(app,{pool,auth:pass,admin:pass,json});
 return routes;
}
function response(){return{statusCode:200,body:null};}
function body(overrides={}){
 return{
  paymentId:"11111111-1111-4111-8111-111111111111",
  campaignName:"Kenya shopping lead campaign",campaignModel:"CPL",
  conversionEvent:"A unique verified customer registration.",
  targetCountries:["KE","UG"],audienceRules:"Adults in Kenya and Uganda who shop online.",
  placementScope:"members",trafficPolicy:"non_incentivized",
  trafficPermissionReference:"",campaignTerms:"Participants must follow the steps, meet the stated eligibility rules, submit accurate evidence and agree to the privacy notice. Duplicate or misleading conversions are not payable.",
  rewardPerConversionKes:100,maxConversions:50,startDate:"",endDate:"",
  ...overrides
 };
}
function fundedPayment(){return{id:"11111111-1111-4111-8111-111111111111",request_id:"request-id",status:"funded",business_fund_id:"fund-id",external_reference:"WH-INV-001",reward_budget_kes:"5000",request_status:"approved",funding_scope:"campaign_only",fund_external_reference:"WHADFUNDS-WH-INV-001",fund_gross_amount:"5000"};}

test("campaign creation refuses invoices that are not provider-confirmed funded",async()=>{
 const pool={query:async()=>({rows:[{...fundedPayment(),status:"awaiting_payment"}]})};
 const handler=harness(pool)["POST /api/admin/advertiser/campaigns"].at(-1),res=response();
 await handler({body:body(),user:{id:"admin-id"}},res);
 assert.equal(res.statusCode,409);
 assert.match(res.body.error,/funded invoice/i);
});

test("campaign creation requires written permission for incentivized traffic",async()=>{
 const pool={query:async()=>({rows:[fundedPayment()]})};
 const handler=harness(pool)["POST /api/admin/advertiser/campaigns"].at(-1),res=response();
 await handler({body:body({trafficPolicy:"incentivized",trafficPermissionReference:""}),user:{id:"admin-id"}},res);
 assert.equal(res.statusCode,400);
 assert.match(res.body.error,/written advertiser\/provider permission/i);
});

test("campaign reward cap cannot exceed the funded reward budget",async()=>{
 const pool={query:async()=>({rows:[fundedPayment()]})};
 const handler=harness(pool)["POST /api/admin/advertiser/campaigns"].at(-1),res=response();
 await handler({body:body({rewardPerConversionKes:200,maxConversions:30}),user:{id:"admin-id"}},res);
 assert.equal(res.statusCode,400);
 assert.match(res.body.error,/cannot exceed/i);
});

test("campaign draft is created only against funded invoice and does not reserve funds",async()=>{
 const calls=[];
 const pool={query:async(sql,params)=>{
  calls.push({sql,params});
  if(sql.startsWith("SELECT p.*"))return{rows:[fundedPayment()]};
  if(sql.startsWith("INSERT INTO advertiser_campaigns"))return{rows:[{id:"campaign-id",campaign_reference:"WH-CMP-ABC",status:"draft",budget_kes:5000}]};
  return{rows:[],rowCount:1};
 }};
 const handler=harness(pool)["POST /api/admin/advertiser/campaigns"].at(-1),res=response();
 await handler({body:body(),user:{id:"admin-id"}},res);
 assert.equal(res.statusCode,201);
 assert.equal(res.body.campaign.status,"draft");
 assert.match(res.body.message,/no funds have been reserved/i);
 assert.equal(calls.filter(x=>/UPDATE business_funds|INSERT INTO business_funds/.test(x.sql)).length,0);
 assert.equal(calls.filter(x=>x.sql.startsWith("INSERT INTO advertiser_campaigns")).length,1);
});

test("campaign review uses an explicit transition and records audit history",async()=>{
 const statements=[];
 const client={
  query:async(sql,params)=>{
   statements.push(sql);
   if(sql==="SELECT * FROM advertiser_campaigns WHERE id=$1 FOR UPDATE")return{rows:[{id:"campaign-id",status:"reviewing"}]};
   if(sql.startsWith("UPDATE advertiser_campaigns"))return{rows:[{campaign_reference:"WH-CMP-ABC",status:"approved"}]};
   return{rows:[],rowCount:1};
  },
  release:()=>{}
 };
 const pool={connect:async()=>client,query:async()=>({rows:[]})};
 const handler=harness(pool)["PATCH /api/admin/advertiser/campaigns/:id"].at(-1),res=response();
 await handler({params:{id:"campaign-id"},body:{status:"approved",adminNotes:"Policy and scope reviewed."},user:{id:"admin-id"}},res);
 assert.equal(res.statusCode,200);
 assert.ok(statements.includes("COMMIT"));
 assert.ok(statements.some(x=>x.includes("admin_audit_logs")));
});

test("approved campaign cannot be activated through the review endpoint",async()=>{
 const client={
  query:async(sql)=>sql==="SELECT * FROM advertiser_campaigns WHERE id=$1 FOR UPDATE"?{rows:[{id:"campaign-id",status:"approved"}]}:{rows:[],rowCount:1},
  release:()=>{}
 };
 const pool={connect:async()=>client,query:async()=>({rows:[]})};
 const handler=harness(pool)["PATCH /api/admin/advertiser/campaigns/:id"].at(-1),res=response();
 await handler({params:{id:"campaign-id"},body:{status:"active"},user:{id:"admin-id"}},res);
 assert.equal(res.statusCode,400);
});

 
test("campaign-only advertiser funds cannot enter the general task funding pool",()=>{
 const advertiserSource=fs.readFileSync("advertiser-routes.js","utf8");
 const serverSource=fs.readFileSync("server.js","utf8");
 assert.match(advertiserSource,/ADD COLUMN IF NOT EXISTS funding_scope text NOT NULL DEFAULT 'general'/);
 assert.match(advertiserSource,/UPDATE business_funds bf SET funding_scope='campaign_only' FROM advertiser_campaign_payments/);
 assert.ok(advertiserSource.includes("bf.funding_scope='campaign_only' AND bf.external_reference=('WHADFUNDS-' || p.external_reference) AND bf.gross_amount=p.reward_budget_kes"));
 assert.match(serverSource,/recorded_by,funding_scope\) VALUES\(\$1,\$2,\$3,\$3,0,\$4,\$5,'campaign_only'\)/);
 assert.match(serverSource,/WHERE id=\$1 AND funding_scope='general' FOR UPDATE/);
 assert.match(serverSource,/WHERE funding_scope='general' AND available_amount >= \$1/);
 assert.match(serverSource,/FROM business_funds WHERE funding_scope='general' ORDER BY created_at DESC LIMIT 100/);
});

test("campaign creation rejects general-purpose funds even when invoice is funded",async()=>{
 const pool={query:async()=>({rows:[{...fundedPayment(),funding_scope:"general"}]})};
 const handler=harness(pool)["POST /api/admin/advertiser/campaigns"].at(-1),res=response();
 await handler({body:body(),user:{id:"admin-id"}},res);
 assert.equal(res.statusCode,409);
 assert.match(res.body.error,/campaign-only reward fund/i);
});

test("verified member can link only the newest unlinked advertiser request matching their email",async()=>{
 const calls=[];
 const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith("UPDATE advertiser_campaign_requests"))return{rowCount:1,rows:[{request_reference:"WH-AD-ABC",status:"received"}]};return{rowCount:0,rows:[]};}};
 const routes=harness(pool),handler=routes["POST /api/my/advertiser-request/link"].at(-1),res=response();
 await handler({user:{id:"member-1",email:"verified@example.com"}},res);
 assert.equal(res.statusCode,200);
 assert.equal(calls[0].params[0],"member-1");
 assert.equal(calls[0].params[1],"verified@example.com");
 assert.match(calls[0].sql,/lower\(contact_email\)=lower\(\$2\)/);
 assert.match(calls[0].sql,/member_id IS NULL/);
 assert.match(calls[0].sql,/ORDER BY created_at DESC LIMIT 1/);
 assert.match(calls[0].sql,/NOT EXISTS \(SELECT 1 FROM advertiser_campaign_requests WHERE member_id=\$1\)/);
});
test("advertiser request status is scoped to the authenticated member",async()=>{
 let params;
 const pool={query:async(sql,p)=>{params=p;return{rowCount:0,rows:[]};}};
 const handler=harness(pool)["GET /api/my/advertiser-request"].at(-1),res=response();
 await handler({user:{id:"member-2"}},res);
 assert.deepEqual(params,["member-2"]);
 assert.equal(res.body.request,null);
});

test("advertiser linking schema enforces one linked request per member",async()=>{
 const {ensureAdvertiserSchema}=require("../advertiser-routes");
 const statements=[];
 await ensureAdvertiserSchema({query:async(sql)=>{statements.push(sql);return{rowCount:0,rows:[]};}});
 assert.ok(statements.some(sql=>sql.includes("CREATE UNIQUE INDEX IF NOT EXISTS advertiser_campaign_requests_one_per_member_idx")));
});

test("advertiser workspace exposes only records linked to the authenticated member request",async()=>{
 const calls=[];
 const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.includes("FROM advertiser_campaign_requests WHERE member_id"))return{rows:[{id:"request-1",request_reference:"WH-AD-1",business_name:"Example"}]};if(sql.includes("FROM advertiser_campaign_payments p WHERE p.request_id"))return{rows:[{status:"awaiting_payment"}]};if(sql.includes("FROM advertiser_campaigns c JOIN advertiser_campaign_payments"))return{rows:[{campaign_reference:"WH-CMP-1",status:"draft"}]};return{rows:[]};}};
 const handler=harness(pool)["GET /api/my/advertiser-workspace"].at(-1),res=response();
 await handler({user:{id:"member-1"}},res);
 assert.equal(res.statusCode,200);assert.equal(res.body.request.request_reference,"WH-AD-1");assert.equal(res.body.payments[0].status,"awaiting_payment");assert.equal(res.body.campaigns[0].status,"draft");
 assert.ok(calls.every(x=>x.params[0]==="member-1"||x.params[0]==="request-1"));
 assert.match(calls[0].sql,/member_id=\$1/);assert.match(calls[2].sql,/c.request_id=\$1/);
});
test("advertiser workspace returns empty state when no request is linked",async()=>{
 const pool={query:async()=>({rows:[]})};
 const handler=harness(pool)["GET /api/my/advertiser-workspace"].at(-1),res=response();
 await handler({user:{id:"member-without-request"}},res);
 assert.deepEqual(res.body,{request:null,payments:[],campaigns:[]});
});

test("advertiser analytics are scoped to the linked request and include daily weekly monthly performance",async()=>{
 const calls=[];const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.includes("FROM advertiser_campaign_requests WHERE member_id"))return{rowCount:1,rows:[{id:"request-1",request_reference:"WH-AD-1",business_name:"Example",status:"approved"}]};if(sql.includes("COUNT(DISTINCT c.id)::int AS campaigns"))return{rowCount:1,rows:[{campaigns:2,approved_campaigns:1,clicks:20,conversions:4,pending_conversions:1,confirmed_conversions:2,rejected_conversions:1,reversed_conversions:0,confirmed_conversion_value_kes:"500",campaign_budget_kes:"5000"}]};return{rowCount:1,rows:[{period_start:"2026-12-01",clicks:2,conversions:1,confirmed_conversions:1,confirmed_value_kes:"100"}]};}};
 const handler=harness(pool)["GET /api/my/advertiser-analytics"].at(-1),res=response();
 await handler({user:{id:"advertiser-member"}},res);
 assert.equal(res.statusCode,200);assert.equal(res.body.summary.clicks,20);assert.deepEqual(Object.keys(res.body.periods),["daily","weekly","monthly"]);assert.equal(calls[0].params[0],"advertiser-member");assert.ok(calls.some(x=>x.sql.includes("interval '30 days'")));assert.ok(calls.some(x=>x.sql.includes("interval '12 weeks'")));assert.ok(calls.some(x=>x.sql.includes("interval '12 months'")));assert.match(res.body.definitions.confirmed_value,/not a payment collected/);
});
test("advertiser analytics return no request for an account without a linked advertiser request",async()=>{
 const pool={query:async()=>({rowCount:0,rows:[]})};
 const handler=harness(pool)["GET /api/my/advertiser-analytics"].at(-1),res=response();
 await handler({user:{id:"other-member"}},res);
 assert.equal(res.statusCode,404);
});

test("advertiser request route requires an authenticated account before creating a request",async()=>{
 const calls=[];const pool={query:async(sql,params)=>{calls.push({sql,params});return{rowCount:0,rows:[]};}};
 const handler=harness(pool)["POST /api/advertiser/campaign-requests"].at(-1),res=response();
 await handler({body:{},get:()=>undefined},res);
 assert.equal(res.statusCode,401);
 assert.equal(calls.length,0);
});
