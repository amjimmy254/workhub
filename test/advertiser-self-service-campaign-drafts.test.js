const test=require("node:test");
const assert=require("node:assert/strict");
const {registerAdvertisers}=require("../advertiser-routes");
function harness(pool){
 const routes={};const app={post:(p,...h)=>routes["POST "+p]=h,get:(p,...h)=>routes["GET "+p]=h,patch:(p,...h)=>routes["PATCH "+p]=h};
 const json=(res,data,status=200)=>{res.statusCode=status;res.body=data;return res;};
 const pass=(req,res,next)=>next();registerAdvertisers(app,{pool,auth:pass,admin:pass,json});return routes;
}
function response(){return{statusCode:200,body:null};}
function payload(overrides={}){return{paymentId:"11111111-1111-4111-8111-111111111111",campaignName:"Kenya shopping lead campaign",campaignModel:"CPL",conversionEvent:"A unique verified customer registration.",targetCountries:["KE","UG"],audienceRules:"Adults in Kenya and Uganda who shop online.",campaignTerms:"Participants must follow the steps, meet the stated eligibility rules, submit accurate evidence and agree to the privacy notice. Duplicate or misleading conversions are not payable.",rewardPerConversionKes:100,maxConversions:50,startDate:"2027-02-01",endDate:"2027-03-01",...overrides};}
function funded(){return{id:"11111111-1111-4111-8111-111111111111",request_id:"request-id",status:"funded",business_fund_id:"fund-id",external_reference:"WH-INV-001",reward_budget_kes:"5000",request_status:"approved",member_id:"member-id",funding_scope:"campaign_only",fund_external_reference:"WHADFUNDS-WH-INV-001",fund_gross_amount:"5000"};}
test("advertiser campaign draft is scoped to their own funded request and uses non-incentivized publisher traffic",async()=>{
 const calls=[];const pool={query:async(sql,params)=>{calls.push({sql,params});if(sql.startsWith("SELECT p.*"))return{rows:[funded()]};if(sql.startsWith("INSERT INTO advertiser_campaigns"))return{rows:[{id:"campaign-id",campaign_reference:"WH-CMP-ABC",status:"draft",budget_kes:5000}]};return{rows:[],rowCount:1};}};
 const h=harness(pool)["POST /api/my/advertiser-campaigns"].at(-1),res=response();await h({body:payload(),user:{id:"member-id"}},res);
 assert.equal(res.statusCode,201);assert.equal(res.body.campaign.status,"draft");
 const insert=calls.find(x=>x.sql.startsWith("INSERT INTO advertiser_campaigns"));assert.ok(insert);assert.match(insert.sql,/'publishers','non_incentivized',NULL/);
 assert.match(res.body.message,/not approved for traffic/i);assert.equal(calls.filter(x=>/UPDATE business_funds|INSERT INTO business_funds/.test(x.sql)).length,0);
});
test("advertiser cannot use another member's funded invoice",async()=>{
 const pool={query:async(sql)=>sql.startsWith("SELECT p.*")?{rows:[]}:{rows:[],rowCount:1}};const h=harness(pool)["POST /api/my/advertiser-campaigns"].at(-1),res=response();
 await h({body:payload(),user:{id:"different-member"}},res);assert.equal(res.statusCode,409);assert.match(res.body.error,/linked to your account/i);
});
test("advertiser campaign reward cap cannot exceed funded campaign budget",async()=>{
 const pool={query:async(sql)=>sql.startsWith("SELECT p.*")?{rows:[funded()]}:{rows:[],rowCount:1}};const h=harness(pool)["POST /api/my/advertiser-campaigns"].at(-1),res=response();
 await h({body:payload({rewardPerConversionKes:200,maxConversions:30}),user:{id:"member-id"}},res);assert.equal(res.statusCode,400);assert.match(res.body.error,/cannot exceed/i);
});
test("advertiser self-service draft requires approved request and funded campaign-only payment",async()=>{
 const pool={query:async(sql)=>sql.startsWith("SELECT p.*")?{rows:[{...funded(),request_status:"reviewing"}]}:{rows:[],rowCount:1}};const h=harness(pool)["POST /api/my/advertiser-campaigns"].at(-1),res=response();
 await h({body:payload(),user:{id:"member-id"}},res);assert.equal(res.statusCode,409);assert.match(res.body.error,/approved/i);
});
