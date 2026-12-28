const test = require("node:test");
const assert = require("node:assert/strict");

const {
  ensureToroxAdvanceSchema,
  validateReserveFunding,
  MAX_MEMBER_ADVANCE_KES
} = require("../torox-advance-reserve");

const fundId = "123e4567-e89b-12d3-a456-426614174000";

test("Torox advance reserve is capped at KSh 500 per member advance", () => {
  assert.equal(MAX_MEMBER_ADVANCE_KES, 500);
});

test("reserve funding validation requires a UUID, whole KSh and evidence", () => {
  assert.deepEqual(validateReserveFunding({ fundId, amountKes: 250, evidenceReference: "BANK-REF-2026" }), {
    fundId, amountKes: 250, evidenceReference: "BANK-REF-2026"
  });
  for (const input of [
    { fundId: "bad", amountKes: 250, evidenceReference: "BANK-REF-2026" },
    { fundId, amountKes: 0, evidenceReference: "BANK-REF-2026" },
    { fundId, amountKes: 1.5, evidenceReference: "BANK-REF-2026" },
    { fundId, amountKes: 250, evidenceReference: "short" }
  ]) assert.throws(() => validateReserveFunding(input));
});

test("Torox advance schema creates constrained reserve, advance and evidence ledger tables", async () => {
  const statements = [];
  const pool = {
    async query(sql) {
      statements.push(String(sql).replace(/\\s+/g, " ").trim());
      return { rows: [], rowCount: 0 };
    }
  };

  await ensureToroxAdvanceSchema(pool);

  assert.equal(statements.length, 15);
  assert.match(statements[0], /CREATE TABLE IF NOT EXISTS torox_advance_reserve/);
  assert.match(statements[0], /outstanding_advances_kes <= funded_balance_kes/);
  assert.match(statements[1], /INSERT INTO torox_advance_reserve/);
  assert.match(statements[2], /CREATE TABLE IF NOT EXISTS torox_member_advances/);
  assert.match(statements[2], /provider_lead_id uuid NOT NULL UNIQUE/);
  assert.match(statements[2], /amount_kes > 0 AND amount_kes <= 500/);
  assert.match(statements[2], /idempotency_key text NOT NULL UNIQUE/);
  assert.ok(statements.some(statement => /CREATE TABLE IF NOT EXISTS torox_advance_ledger/.test(statement)));
  assert.ok(statements.some(statement => /reference text NOT NULL UNIQUE/.test(statement)));
  assert.ok(statements.some(statement => /source_fund_id uuid REFERENCES business_funds/.test(statement)));
  assert.ok(statements.some(statement => /torox_advance_ledger_source_fund_once_idx/.test(statement)));
});

test("schema setup propagates database failures instead of hiding them", async () => {
  const expected = new Error("database unavailable");
  const pool = { async query() { throw expected; } };
  await assert.rejects(ensureToroxAdvanceSchema(pool), error => error === expected);
});


test("reserve funding refuses advertiser or campaign-restricted funds without allocating", async () => {
  const { registerToroxAdvanceAdmin } = require("../torox-advance-reserve");
  const routes = {};
  const app = { get(path, ...handlers) { routes["GET " + path] = handlers.at(-1); }, post(path, ...handlers) { routes["POST " + path] = handlers.at(-1); } };
  let updates = 0;
  const db = { async query(sql) {
    if (String(sql).includes("FROM business_funds WHERE id=$1 FOR UPDATE")) return { rowCount: 1, rows: [{ id: fundId, funding_scope: "advertiser", available_amount: 1000 }] };
    if (String(sql).includes("UPDATE business_funds")) updates++;
    return { rowCount: 0, rows: [] };
  }};
  registerToroxAdvanceAdmin(app, { pool: { query: async()=>({rows:[]}) }, auth: (_q,_s,n)=>n(), admin: (_q,_s,n)=>n(), tx: fn=>fn(db), json: (res,body,status=200)=>{res.body=body;res.status=status;return res;} });
  const req = { body: { fundId, amountKes: 200, evidenceReference: "BANK-REF-2026" }, user: { id: "admin-1" } };
  const res = {};
  await routes["POST /api/admin/torox/advance-reserve/fund"](req,res);
  assert.equal(res.status,403);
  assert.match(res.body.error,/Only unrestricted general business funds/);
  assert.equal(updates,0);
});

test("reserve funding refuses allocations above the locked general-fund balance", async () => {
  const { registerToroxAdvanceAdmin } = require("../torox-advance-reserve");
  const routes = {};
  const app = { get(path, ...handlers) { routes["GET " + path] = handlers.at(-1); }, post(path, ...handlers) { routes["POST " + path] = handlers.at(-1); } };
  let updates = 0;
  const db = { async query(sql) {
    if (String(sql).includes("FROM business_funds WHERE id=$1 FOR UPDATE")) return { rowCount: 1, rows: [{ id: fundId, funding_scope: "general", available_amount: 100 }] };
    if (String(sql).includes("UPDATE business_funds")) updates++;
    return { rowCount: 0, rows: [] };
  }};
  registerToroxAdvanceAdmin(app, { pool: { query: async()=>({rows:[]}) }, auth: (_q,_s,n)=>n(), admin: (_q,_s,n)=>n(), tx: fn=>fn(db), json: (res,body,status=200)=>{res.body=body;res.status=status;return res;} });
  const req = { body: { fundId, amountKes: 200, evidenceReference: "BANK-REF-2026" }, user: { id: "admin-1" } };
  const res = {};
  await routes["POST /api/admin/torox/advance-reserve/fund"](req,res);
  assert.equal(res.status,409);
  assert.match(res.body.error,/does not have enough/);
  assert.equal(updates,0);
});

test("reserve funding records an atomic allocation and audit entry for an eligible general fund", async () => {
  const { registerToroxAdvanceAdmin } = require("../torox-advance-reserve");
  const routes = {};
  const app = { get(path, ...handlers) { routes["GET " + path] = handlers.at(-1); }, post(path, ...handlers) { routes["POST " + path] = handlers.at(-1); } };
  const calls = [];
  const db = { async query(sql, params=[]) {
    const q = String(sql); calls.push(q);
    if (q.includes("FROM business_funds WHERE id=$1 FOR UPDATE")) return { rowCount: 1, rows: [{ id: fundId, source_name: "General revenue", external_reference: "GEN-001", funding_scope: "general", available_amount: 1000 }] };
    if (q.includes("FROM torox_advance_reserve")) return { rowCount: 1, rows: [{ funded_balance_kes: 0, outstanding_advances_kes: 0 }] };
    if (q.includes("UPDATE business_funds")) return { rowCount: 1, rows: [{ id: fundId }] };
    if (q.includes("INSERT INTO torox_advance_ledger")) return { rowCount: 1, rows: [{ id: "ledger-1", reference: params[1], amount_kes: params[0], created_at: "2026-12-28T00:00:00Z" }] };
    return { rowCount: 1, rows: [] };
  }};
  registerToroxAdvanceAdmin(app, { pool: { query: async()=>({rows:[]}) }, auth: (_q,_s,n)=>n(), admin: (_q,_s,n)=>n(), tx: fn=>fn(db), json: (res,body,status=200)=>{res.body=body;res.status=status;return res;} });
  const req = { body: { fundId, amountKes: 200, evidenceReference: "BANK-REF-2026" }, user: { id: "admin-1" } };
  const res = {};
  await routes["POST /api/admin/torox/advance-reserve/fund"](req,res);
  assert.equal(res.status,201);
  assert.equal(res.body.remainingGeneralFundKes,800);
  assert.equal(res.body.entry.amount_kes,200);
  assert.ok(calls.some(q=>q.includes("UPDATE torox_advance_reserve")));
  assert.ok(calls.some(q=>q.includes("INSERT INTO admin_audit_logs")));
});


test("Torox advance reservation creates a reserve-only record for a confirmed lead", async () => {
 const {registerToroxAdvanceAdmin}=require("../torox-advance-reserve"); const routes={};
 const app={get(p,...h){routes["GET "+p]=h.at(-1)},post(p,...h){routes["POST "+p]=h.at(-1)}};
 const leadId="123e4567-e89b-12d3-a456-426614174001", memberId="123e4567-e89b-12d3-a456-426614174002", calls=[];
 const db={async query(sql,params=[]){const q=String(sql);calls.push(q);
  if(q.includes("FROM provider_leads"))return {rowCount:1,rows:[{id:leadId,provider:"torox",provider_transaction_id:"TX-1",member_id:memberId,status:"provider_confirmed",provider_reward_value:120,provider_reward_currency:"KES"}]};
  if(q.includes("FROM members"))return {rowCount:1,rows:[{id:memberId}]};
  if(q.includes("FROM torox_member_advances WHERE provider_lead_id"))return {rowCount:0,rows:[]};
  if(q.includes("SUM(amount_kes)"))return {rowCount:1,rows:[{outstanding_kes:100}]};
  if(q.includes("FROM torox_advance_reserve"))return {rowCount:1,rows:[{funded_balance_kes:1000,outstanding_advances_kes:200}]};
  if(q.includes("INSERT INTO torox_member_advances"))return {rowCount:1,rows:[{id:"advance-1",status:"reserved",amount_kes:120}]};
  return {rowCount:1,rows:[]};
 }};
 registerToroxAdvanceAdmin(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),admin:(_q,_s,n)=>n(),tx:fn=>fn(db),json:(res,body,status=200)=>{res.body=body;res.status=status;return res;}});
 const res={}; await routes["POST /api/admin/torox/advance-reserve/reserve"]({body:{providerLeadId:leadId,amountKes:120},user:{id:"admin-1"}},res);
 assert.equal(res.status,201); assert.equal(res.body.advance.status,"reserved"); assert.equal(res.body.reserveAvailableKes,680);
 assert.match(res.body.message,/member has not been paid/); assert.ok(calls.some(q=>q.includes("INSERT INTO torox_advance_ledger")));
 assert.equal(calls.some(q=>q.includes("UPDATE wallets")),false);
});

test("Torox advance reservation rejects unconfirmed leads", async () => {
 const {registerToroxAdvanceAdmin}=require("../torox-advance-reserve"); const routes={};
 const app={get(p,...h){routes["GET "+p]=h.at(-1)},post(p,...h){routes["POST "+p]=h.at(-1)}};
 const db={async query(sql){if(String(sql).includes("FROM provider_leads"))return {rowCount:1,rows:[{id:fundId,provider:"torox",provider_transaction_id:"TX",member_id:fundId,status:"provider_hold",provider_reward_value:100,provider_reward_currency:"KES"}]};return {rowCount:0,rows:[]};}};
 registerToroxAdvanceAdmin(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),admin:(_q,_s,n)=>n(),tx:fn=>fn(db),json:(res,body,status=200)=>{res.body=body;res.status=status;return res;}});
 const res={}; await routes["POST /api/admin/torox/advance-reserve/reserve"]({body:{providerLeadId:fundId,amountKes:100},user:{id:"admin-1"}},res);
 assert.equal(res.status,409); assert.match(res.body.error,/provider-confirmed Torox conversion/);
});

test("Torox advance reservation enforces cumulative member exposure", async () => {
 const {registerToroxAdvanceAdmin}=require("../torox-advance-reserve"); const routes={};
 const app={get(p,...h){routes["GET "+p]=h.at(-1)},post(p,...h){routes["POST "+p]=h.at(-1)}};
 const leadId="123e4567-e89b-12d3-a456-426614174003", memberId="123e4567-e89b-12d3-a456-426614174004";
 const db={async query(sql){const q=String(sql);
  if(q.includes("FROM provider_leads"))return {rowCount:1,rows:[{id:leadId,provider:"torox",provider_transaction_id:"TX",member_id:memberId,status:"provider_confirmed",provider_reward_value:300,provider_reward_currency:"KES"}]};
  if(q.includes("FROM members"))return {rowCount:1,rows:[{id:memberId}]};
  if(q.includes("FROM torox_member_advances WHERE provider_lead_id"))return {rowCount:0,rows:[]};
  if(q.includes("SUM(amount_kes)"))return {rowCount:1,rows:[{outstanding_kes:250}]};
  return {rowCount:0,rows:[]};
 }};
 registerToroxAdvanceAdmin(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),admin:(_q,_s,n)=>n(),tx:fn=>fn(db),json:(res,body,status=200)=>{res.body=body;res.status=status;return res;}});
 const res={}; await routes["POST /api/admin/torox/advance-reserve/reserve"]({body:{providerLeadId:leadId,amountKes:300},user:{id:"admin-1"}},res);
 assert.equal(res.status,409); assert.match(res.body.error,/KSh 500 outstanding-advance limit/);
});


test("advance credit is an explicit admin-only wallet ledger credit and is idempotent", async () => {
 const {registerToroxAdvanceAdmin}=require("../torox-advance-reserve"); const routes={};
 const app={get(p,...h){routes["GET "+p]=h.at(-1)},post(p,...h){routes["POST "+p]=h.at(-1)}};
 const advanceId="123e4567-e89b-12d3-a456-426614174005", leadId="123e4567-e89b-12d3-a456-426614174006", memberId="123e4567-e89b-12d3-a456-426614174007", calls=[];
 const db={async query(sql,params=[]){const q=String(sql);calls.push(q);
  if(q.includes("FROM torox_member_advances WHERE id=$1"))return {rowCount:1,rows:[{id:advanceId,provider_lead_id:leadId,member_id:memberId,amount_kes:100,status:"reserved"}]};
  if(q.includes("FROM provider_leads WHERE id=$1"))return {rowCount:1,rows:[{id:leadId,status:"provider_confirmed",provider:"torox",member_id:memberId,provider_transaction_id:"TX-ADV"}]};
  if(q.includes("FROM torox_advance_reserve"))return {rowCount:1,rows:[{funded_balance_kes:500,outstanding_advances_kes:100}]};
  if(q.includes("FROM wallets"))return {rowCount:1,rows:[{id:"wallet-1",earnings_balance:50,available_balance:50}]};
  if(q.includes("UPDATE torox_member_advances"))return {rowCount:1,rows:[{id:advanceId,member_id:memberId,provider_lead_id:leadId,amount_kes:100,status:"credited",wallet_transaction_reference:"torox-advance-credit:"+advanceId}]};
  return {rowCount:1,rows:[]};
 }};
 const ledgerCalls=[];
 registerToroxAdvanceAdmin(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),admin:(_q,_s,n)=>n(),tx:fn=>fn(db),ledger:async(_db,p)=>ledgerCalls.push(p),json:(res,body,status=200)=>{res.body=body;res.status=status;return res;}});
 const res={}; await routes["POST /api/admin/torox/advance-reserve/:id/credit"]({params:{id:advanceId},body:{},user:{id:"admin-1"}},res);
 assert.equal(res.status,201); assert.equal(res.body.advance.status,"credited"); assert.equal(ledgerCalls.length,1); assert.equal(ledgerCalls[0].amount,100);
 assert.ok(calls.some(q=>q.includes("UPDATE wallets"))); assert.ok(calls.some(q=>q.includes("INSERT INTO admin_audit_logs")));
});


test("reconciliation and reversal review routes are registered", () => {
 const {registerToroxAdvanceAdmin}=require("../torox-advance-reserve"); const routes={};
 const app={get(p,...h){routes["GET "+p]=h.at(-1)},post(p,...h){routes["POST "+p]=h.at(-1)}};
 registerToroxAdvanceAdmin(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),admin:(_q,_s,n)=>n(),tx:fn=>fn({query:async()=>({rows:[],rowCount:0})}),ledger:async()=>{},json:()=>({})});
 assert.equal(typeof routes["POST /api/admin/torox/advance-reserve/:id/reconcile"],"function");
 assert.equal(typeof routes["POST /api/admin/torox/advance-reserve/:id/reversal-review"],"function");
});


test("Torox settlement validation accepts provider batch settlements and separately verifies lead evidence", () => {
 const {validateToroxSettlementMatch,validateToroxTransactionEvidence}=require("../torox-advance-reserve");
 const lead={provider:"torox",status:"provider_confirmed",provider_transaction_id:"TOROX-TX-123"};
 const base={provider_name:"Torox",status:"converted",business_fund_id:"fund-1",provider_reference:"BATCH-SETTLEMENT-01"};
 assert.equal(validateToroxSettlementMatch(lead,base),true);
 assert.equal(validateToroxSettlementMatch(lead,{...base,status:"received"}),false);
 assert.equal(validateToroxSettlementMatch(lead,{...base,business_fund_id:null}),false);
 assert.equal(validateToroxSettlementMatch(lead,{...base,provider_name:"Other"}),false);
 assert.equal(validateToroxSettlementMatch({...lead,provider:"other"},base),false);
 assert.equal(validateToroxTransactionEvidence(lead,"TOROX-TX-123","BANK-STATEMENT-123"),true);
 assert.equal(validateToroxTransactionEvidence(lead,"OTHER-TX","BANK-STATEMENT-123"),false);
 assert.equal(validateToroxTransactionEvidence(lead,"TOROX-TX-123","short"),false);
});


test("reversal before advance credit releases reserved exposure without touching a wallet", async () => {
 const {registerToroxAdvanceAdmin}=require("../torox-advance-reserve"); const routes={}; const calls=[];
 const advanceId="123e4567-e89b-12d3-a456-426614174008",leadId="123e4567-e89b-12d3-a456-426614174009";
 const db={async query(sql){const q=String(sql);calls.push(q);
  if(q.includes("FROM torox_member_advances WHERE id=$1"))return {rowCount:1,rows:[{id:advanceId,provider_lead_id:leadId,member_id:"member-1",amount_kes:120,status:"reserved",reserve_released_at:null}]};
  if(q.includes("FROM provider_leads WHERE id=$1"))return {rowCount:1,rows:[{id:leadId,provider:"torox",status:"provider_reversed",member_id:"member-1"}]};
  if(q.includes("FROM torox_advance_reserve"))return {rowCount:1,rows:[{outstanding_advances_kes:120}]};
  if(q.includes("UPDATE torox_member_advances SET status='reversal_review'"))return {rowCount:1,rows:[{id:advanceId,status:"reversal_review",reserve_released_at:new Date(),reversal_review_at:new Date()}]};
  return {rowCount:1,rows:[]};
 }};
 const app={get(p,...h){routes["GET "+p]=h.at(-1)},post(p,...h){routes["POST "+p]=h.at(-1)}};
 registerToroxAdvanceAdmin(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),admin:(_q,_s,n)=>n(),tx:fn=>fn(db),json:(res,body,status=200)=>{res.body=body;res.status=status;return res;}});
 const res={};await routes["POST /api/admin/torox/advance-reserve/:id/reversal-review"]({params:{id:advanceId},user:{id:"admin-1"}},res);
 assert.equal(res.status,200);assert.equal(res.body.walletDebitPerformed,false);
 assert.ok(calls.some(q=>q.includes("SET outstanding_advances_kes=outstanding_advances_kes-$1")));
 assert.ok(calls.some(q=>q.includes("entry_type,amount_kes,advance_id,reference,details")&&q.includes("advance_release")));
 assert.equal(calls.some(q=>q.includes("UPDATE wallets")),false);
});

test("reversal after advance credit keeps exposure for review and never debits the member wallet", async () => {
 const {registerToroxAdvanceAdmin}=require("../torox-advance-reserve"); const routes={}; const calls=[];
 const advanceId="123e4567-e89b-12d3-a456-426614174010",leadId="123e4567-e89b-12d3-a456-426614174011";
 const db={async query(sql){const q=String(sql);calls.push(q);
  if(q.includes("FROM torox_member_advances WHERE id=$1"))return {rowCount:1,rows:[{id:advanceId,provider_lead_id:leadId,member_id:"member-2",amount_kes:120,status:"credited",reserve_released_at:null}]};
  if(q.includes("FROM provider_leads WHERE id=$1"))return {rowCount:1,rows:[{id:leadId,provider:"torox",status:"reversal_after_payment",member_id:"member-2"}]};
  if(q.includes("FROM torox_advance_reserve"))return {rowCount:1,rows:[{outstanding_advances_kes:120}]};
  if(q.includes("UPDATE torox_member_advances SET status='reversal_review'"))return {rowCount:1,rows:[{id:advanceId,status:"reversal_review",reserve_released_at:null,reversal_review_at:new Date()}]};
  return {rowCount:1,rows:[]};
 }};
 const app={get(p,...h){routes["GET "+p]=h.at(-1)},post(p,...h){routes["POST "+p]=h.at(-1)}};
 registerToroxAdvanceAdmin(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),admin:(_q,_s,n)=>n(),tx:fn=>fn(db),json:(res,body,status=200)=>{res.body=body;res.status=status;return res;}});
 const res={};await routes["POST /api/admin/torox/advance-reserve/:id/reversal-review"]({params:{id:advanceId},user:{id:"admin-1"}},res);
 assert.equal(res.status,200);assert.equal(res.body.walletDebitPerformed,false);
 assert.equal(calls.some(q=>q.includes("SET outstanding_advances_kes=outstanding_advances_kes-$1")),false);
 assert.equal(calls.some(q=>q.includes("UPDATE wallets")),false);
});


function makeReconcileHarness(overrides = {}) {
 const {registerToroxAdvanceAdmin}=require("../torox-advance-reserve");
 const routes={},calls=[];
 const advanceId="123e4567-e89b-12d3-a456-426614174020",leadId="123e4567-e89b-12d3-a456-426614174021",settlementId="123e4567-e89b-12d3-a456-426614174022",fundId="123e4567-e89b-12d3-a456-426614174023";
 const records={
  advance:{id:advanceId,provider_lead_id:leadId,member_id:"member-3",amount_kes:120,status:"credited"},
  lead:{id:leadId,provider:"torox",status:"provider_confirmed",member_id:"member-3",provider_transaction_id:"TX-EXACT-1",provider_payout_usd:2,provider_reward_value:120},
  settlement:{id:settlementId,provider_name:"Torox",provider_reference:"TX-EXACT-1",status:"converted",business_fund_id:fundId,kes_amount:300,allocated_kes:0},
  fund:{id:fundId,available_amount:200},
  reserve:{funded_balance_kes:500,outstanding_advances_kes:120},
  settings:{provider_kes_per_usd:130,provider_member_share_percent:43,provider_owner_share_percent:57}
 };
 Object.assign(records,overrides);
 const db={async query(sql,params=[]){const q=String(sql);calls.push({q,params});
  if(q.includes("FROM torox_member_advances WHERE id=$1"))return {rowCount:1,rows:[records.advance]};
  if(q.includes("FROM provider_leads WHERE id=$1"))return {rowCount:1,rows:[records.lead]};
  if(q.includes("FROM provider_settlements WHERE id=$1"))return {rowCount:1,rows:[records.settlement]};
  if(q.includes("FROM workhub_finance_settings"))return {rowCount:1,rows:[records.settings]};
  if(q.includes("FROM business_funds WHERE id=$1"))return {rowCount:1,rows:[records.fund]};
  if(q.includes("FROM torox_advance_reserve"))return {rowCount:1,rows:[records.reserve]};
  if(q.includes("FROM torox_settlement_allocations"))return {rowCount:0,rows:[]};
  if(q.includes("UPDATE business_funds"))return {rowCount:1,rows:[{id:fundId}]};
  if(q.includes("UPDATE torox_member_advances"))return {rowCount:1,rows:[{...records.advance,status:"recovered",recovery_settlement_id:settlementId}]};
  if(q.includes("UPDATE provider_leads"))return {rowCount:1,rows:[{id:leadId}]};
  return {rowCount:1,rows:[]};
 }};
 const app={get(p,...h){routes["GET "+p]=h.at(-1)},post(p,...h){routes["POST "+p]=h.at(-1)}};
 registerToroxAdvanceAdmin(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),admin:(_q,_s,n)=>n(),tx:fn=>fn(db),json:(res,body,status=200)=>{res.body=body;res.status=status;return res;}});
 return {routes,calls,advanceId,settlementId};
}

test("Torox reconciliation rejects insufficient converted settlement funds before any financial write", async () => {
 const h=makeReconcileHarness({settlement:{id:"123e4567-e89b-12d3-a456-426614174022",provider_name:"Torox",provider_reference:"TX-EXACT-1",status:"converted",business_fund_id:"123e4567-e89b-12d3-a456-426614174023",kes_amount:200,allocated_kes:0}});
 const res={};await h.routes["POST /api/admin/torox/advance-reserve/:id/reconcile"]({params:{id:h.advanceId},body:{settlementId:h.settlementId,providerTransactionReference:"TX-EXACT-1",evidenceReference:"TOROX-EVIDENCE-123"},user:{id:"admin-1"}},res);
 assert.equal(res.status,409);assert.match(res.body.error,/insufficient unallocated KSh/);
 assert.equal(h.calls.some(x=>x.q.startsWith("UPDATE ")||x.q.startsWith("INSERT ")),false);
});

test("Torox reconciliation recovers reserve once, allocates gross settlement and does not credit wallet twice", async () => {
 const h=makeReconcileHarness();
 const res={};await h.routes["POST /api/admin/torox/advance-reserve/:id/reconcile"]({params:{id:h.advanceId},body:{settlementId:h.settlementId,providerTransactionReference:"TX-EXACT-1",evidenceReference:"TOROX-SETTLEMENT-REF"},user:{id:"admin-1"}},res);
 assert.equal(res.status,200);assert.equal(res.body.advance.status,"recovered");
 const fundDebit=h.calls.find(x=>x.q.includes("UPDATE business_funds"));
 assert.equal(fundDebit.params[0],134);
 const settlementAllocation=h.calls.find(x=>x.q.includes("UPDATE provider_settlements"));
 assert.equal(settlementAllocation.params[0],260);
 const reserveRecovery=h.calls.find(x=>x.q.includes("UPDATE torox_advance_reserve"));
 assert.doesNotMatch(reserveRecovery.q,/funded_balance_kes=funded_balance_kes\+/);
 assert.match(reserveRecovery.q,/outstanding_advances_kes=outstanding_advances_kes-\$1/);
 assert.ok(h.calls.some(x=>x.q.includes("INSERT INTO hubstar_pool_ledger")));
 assert.ok(h.calls.some(x=>x.q.includes("INSERT INTO torox_advance_ledger")));
 assert.ok(h.calls.some(x=>x.q.includes("INSERT INTO torox_settlement_allocations")));
 assert.equal(h.calls.some(x=>x.q.includes("UPDATE wallets")),false);
});


test("Torox reversal after settlement recovery is recorded as a loss for admin review without wallet debit", async () => {
 const {registerToroxAdvanceAdmin}=require("../torox-advance-reserve");const routes={},calls=[];
 const advanceId="123e4567-e89b-12d3-a456-426614174030",leadId="123e4567-e89b-12d3-a456-426614174031";
 const db={async query(sql){const q=String(sql);calls.push(q);
  if(q.includes("FROM torox_member_advances WHERE id=$1"))return {rowCount:1,rows:[{id:advanceId,provider_lead_id:leadId,member_id:"member-4",amount_kes:120,status:"recovered"}]};
  if(q.includes("FROM provider_leads WHERE id=$1"))return {rowCount:1,rows:[{id:leadId,provider:"torox",status:"reversal_after_payment",member_id:"member-4"}]};
  if(q.includes("UPDATE torox_member_advances SET status='reversal_review'"))return {rowCount:1,rows:[{id:advanceId,status:"reversal_review"}]};
  return {rowCount:1,rows:[]};
 }};
 const app={get(p,...h){routes["GET "+p]=h.at(-1)},post(p,...h){routes["POST "+p]=h.at(-1)}};
 registerToroxAdvanceAdmin(app,{pool:{query:async()=>({rows:[]})},auth:(_q,_s,n)=>n(),admin:(_q,_s,n)=>n(),tx:fn=>fn(db),json:(res,body,status=200)=>{res.body=body;res.status=status;return res;}});
 const res={};await routes["POST /api/admin/torox/advance-reserve/:id/reversal-review"]({params:{id:advanceId},user:{id:"admin-1"}},res);
 assert.equal(res.status,200);assert.equal(res.body.walletDebitPerformed,false);
 assert.ok(calls.some(q=>q.includes("entry_type,amount_kes,advance_id,reference,details")&&q.includes("reversal_loss")));
 assert.equal(calls.some(q=>q.includes("UPDATE wallets")),false);
});
