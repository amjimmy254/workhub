const test=require("node:test");
const assert=require("node:assert/strict");
const crypto=require("node:crypto");
const {registerTorox}=require("../torox-routes");

const memberId="123e4567-e89b-12d3-a456-426614174000";
const placementKey="auto-credit-test-key";
const offerId="offer-auto-1";

function makeHarness(){
 const routes={},calls=[],ledgerEntries=[];
 const app={get(path,...h){routes["GET "+path]=h.at(-1)},post(path,...h){routes["POST "+path]=h.at(-1)}};
 const db={async query(sql,params=[]){const q=String(sql);calls.push({q,params});
  if(q.includes("FROM members WHERE id=$1"))return {rowCount:1,rows:[{id:memberId}]};
  if(q.includes("FROM torox_postback_events WHERE id=$1"))return {rowCount:0,rows:[]};
  if(q.includes("FROM provider_leads WHERE provider='torox' AND provider_transaction_id=$1"))return {rowCount:0,rows:[]};
  return {rowCount:1,rows:[]};
 }};
 registerTorox(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),tx:fn=>fn(db)});
 const sig=crypto.createHash("md5").update(offerId+"-"+memberId+"-"+placementKey).digest("hex");
 const req={headers:{"x-forwarded-for":"44.212.211.226"},query:{id:"TX-AUTO-1",oid:offerId,user_id:memberId,amount:"100",payout:"1",currency_name:"KSh",o_name:"Approved offer",sig}};
 const res={statusCode:200,status(n){this.statusCode=n;return this},type(){return this},send(body){this.body=body;return this}};
 return {routes,db,calls,ledgerEntries,req,res};
}

test("approved Torox postback records a confirmed provider lead without automatic wallet credit",async()=>{
 const previous=process.env.TOROX_PLACEMENT_KEY;
 process.env.TOROX_PLACEMENT_KEY=placementKey;
 try{
  const h=makeHarness();
  await h.routes["GET /api/providers/torox/postback"](h.req,h.res);
  assert.equal(h.res.statusCode,200);
  assert.equal(h.res.body,"1");
  assert.ok(h.calls.some(x=>x.q.includes("INSERT INTO provider_leads") && x.q.includes("'provider_confirmed'")));
  assert.ok(h.calls.some(x=>x.q.includes("INSERT INTO torox_postback_events")));
  assert.equal(h.calls.some(x=>x.q.includes("UPDATE wallets")),false);
  assert.equal(h.calls.some(x=>x.q.includes("torox_advance_reserve")),false);
  assert.equal(h.ledgerEntries.length,0);
 }finally{
  if(previous===undefined) delete process.env.TOROX_PLACEMENT_KEY;
  else process.env.TOROX_PLACEMENT_KEY=previous;
 }
});

test("Torox postback rejects an invalid signature without changing wallet or provider records",async()=>{
 const previous=process.env.TOROX_PLACEMENT_KEY;
 process.env.TOROX_PLACEMENT_KEY=placementKey;
 try{
  const h=makeHarness();
  h.req.query.sig="00000000000000000000000000000000";
  await h.routes["GET /api/providers/torox/postback"](h.req,h.res);
  assert.equal(h.res.statusCode,403);
  assert.equal(h.res.body,"0");
  assert.equal(h.calls.some(x=>x.q.includes("INSERT INTO provider_leads")),false);
  assert.equal(h.calls.some(x=>x.q.includes("UPDATE wallets")),false);
  assert.equal(h.ledgerEntries.length,0);
 }finally{
  if(previous===undefined) delete process.env.TOROX_PLACEMENT_KEY;
  else process.env.TOROX_PLACEMENT_KEY=previous;
 }
});
