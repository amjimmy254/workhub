const test=require("node:test");
const assert=require("node:assert/strict");
const crypto=require("node:crypto");
const {registerTorox}=require("../torox-routes");

const memberId="123e4567-e89b-12d3-a456-426614174000";
const placementKey="auto-credit-test-key";
const offerId="offer-auto-1";
function makeHarness({memberOutstanding=0,reserveAvailable=1000,walletExists=true}={}){
 const routes={},calls=[],ledgerEntries=[];
 const app={get(path,...h){routes["GET "+path]=h.at(-1)},post(path,...h){routes["POST "+path]=h.at(-1)}};
 const db={async query(sql,params=[]){const q=String(sql);calls.push({q,params});
  if(q.includes("FROM members WHERE id=$1"))return {rowCount:1,rows:[{id:memberId}]};
  if(q.includes("FROM torox_postback_events WHERE id=$1"))return {rowCount:0,rows:[]};
  if(q.includes("FROM provider_leads WHERE provider='torox' AND provider_transaction_id=$1"))return {rowCount:0,rows:[]};
  if(q.includes("SELECT id,provider,provider_transaction_id,member_id,status,provider_reward_value,provider_reward_currency FROM provider_leads"))return {rowCount:1,rows:[{id:"123e4567-e89b-12d3-a456-426614174010",provider:"torox",provider_transaction_id:"TX-AUTO-1",member_id:memberId,status:"provider_confirmed",provider_reward_value:100,provider_reward_currency:"KES"}]};
  if(q.includes("FROM torox_advance_reserve"))return {rowCount:1,rows:[{funded_balance_kes:reserveAvailable,outstanding_advances_kes:0}]};
  if(q.includes("SUM(amount_kes)"))return {rowCount:1,rows:[{outstanding_kes:memberOutstanding}]};
  if(q.includes("INSERT INTO torox_member_advances"))return {rowCount:1,rows:[{id:"123e4567-e89b-12d3-a456-426614174011",amount_kes:100,status:"reserved"}]};
  if(q.includes("FROM wallets WHERE member_id=$1"))return {rowCount:walletExists?1:0,rows:walletExists?[{id:"wallet-1",earnings_balance:50,available_balance:50}]:[]};
  return {rowCount:1,rows:[]};
 }};
 registerTorox(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),tx:fn=>fn(db),ledger:async(_db,entry)=>ledgerEntries.push(entry)});
 const sig=crypto.createHash("md5").update(offerId+"-"+memberId+"-"+placementKey).digest("hex");
 const req={headers:{"x-forwarded-for":"44.212.211.226"},query:{id:"TX-AUTO-1",oid:offerId,user_id:memberId,amount:"100",payout:"1",currency_name:"KSh",o_name:"Approved offer",sig}};
 const res={statusCode:200,status(n){this.statusCode=n;return this},type(){return this},send(body){this.body=body;return this}};
 return {routes,db,calls,ledgerEntries,req,res};
}

test("approved Torox postback automatically credits wallet from funded reserve",async()=>{
 const h=makeHarness();
 await h.routes["GET /api/providers/torox/postback"](h.req,h.res);
 assert.equal(h.res.statusCode,200);assert.equal(h.res.body,"1");
 assert.ok(h.calls.some(x=>x.q.includes("UPDATE wallets")));
 assert.ok(h.calls.some(x=>x.q.includes("UPDATE torox_advance_reserve SET outstanding_advances_kes=outstanding_advances_kes+$1")));
 assert.equal(h.ledgerEntries.length,1);assert.equal(h.ledgerEntries[0].amount,100);
 assert.ok(h.calls.some(x=>x.q.includes("TOROX-ADVANCE-CREDIT:")));
});

test("automatic Torox credit is skipped when reserve or member cap is insufficient",async()=>{
 for(const options of [{reserveAvailable:50},{memberOutstanding:450}]){
  const h=makeHarness(options);
  await h.routes["GET /api/providers/torox/postback"](h.req,h.res);
  assert.equal(h.res.statusCode,200);
  assert.equal(h.calls.some(x=>x.q.includes("UPDATE wallets")),false);
  assert.equal(h.ledgerEntries.length,0);
 }
});

test("automatic Torox credit does not create a payable advance without a wallet",async()=>{
 const h=makeHarness({walletExists:false});
 await h.routes["GET /api/providers/torox/postback"](h.req,h.res);
 assert.equal(h.res.statusCode,200);
 assert.equal(h.calls.some(x=>x.q.includes("UPDATE wallets")),false);
 assert.ok(h.calls.some(x=>x.q.includes("DELETE FROM torox_member_advances")));
});
