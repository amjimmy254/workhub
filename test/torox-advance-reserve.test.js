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

  assert.equal(statements.length, 8);
  assert.match(statements[0], /CREATE TABLE IF NOT EXISTS torox_advance_reserve/);
  assert.match(statements[0], /outstanding_advances_kes <= funded_balance_kes/);
  assert.match(statements[1], /INSERT INTO torox_advance_reserve/);
  assert.match(statements[2], /CREATE TABLE IF NOT EXISTS torox_member_advances/);
  assert.match(statements[2], /provider_lead_id uuid NOT NULL UNIQUE/);
  assert.match(statements[2], /amount_kes > 0 AND amount_kes <= 500/);
  assert.match(statements[2], /idempotency_key text NOT NULL UNIQUE/);
  assert.match(statements[4], /CREATE TABLE IF NOT EXISTS torox_advance_ledger/);
  assert.match(statements[4], /reference text NOT NULL UNIQUE/);
  assert.match(statements[5], /source_fund_id uuid REFERENCES business_funds/);
  assert.match(statements[6], /torox_advance_ledger_source_fund_once_idx/);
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
