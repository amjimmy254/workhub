const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { registerCampaignFinanceLedgerInspector } = require("../campaign-finance-ledger-inspector");

function harness(pool) {
  const routes = {};
  const app = { get: (path, ...handlers) => { routes["GET " + path] = handlers; } };
  const json = (res, data, status = 200) => { res.statusCode = status; res.body = data; return res; };
  const pass = (req, res, next) => next();
  registerCampaignFinanceLedgerInspector(app, { pool, auth: pass, admin: pass, json });
  return routes;
}
const response = () => ({ statusCode: 200, body: null });

test("ledger inspector requires valid campaign UUID and bounded page size", async () => {
  const pool = { query: async () => { throw new Error("Database should not be queried"); } };
  const handler = harness(pool)["GET /api/admin/advertiser/finance-ledger"].at(-1);
  const badId = response();
  await handler({ query: { campaignId: "not-a-uuid" } }, badId);
  assert.equal(badId.statusCode, 400);
  const badLimit = response();
  await handler({ query: { limit: "201" } }, badLimit);
  assert.equal(badLimit.statusCode, 400);
});

test("ledger inspector returns journal evidence and account definitions without side effects", async () => {
  const calls = [];
  const pool = { query: async (sql, params) => {
    calls.push({ sql, params });
    return calls.length === 1
      ? { rowCount: 1, rows: [{ id: "journal-1", status: "posted", amount_kes: "5000", lines: [] }] }
      : { rowCount: 1, rows: [{ account_code: "CAMPAIGN-CASH", account_type: "asset" }] };
  } };
  const handler = harness(pool)["GET /api/admin/advertiser/finance-ledger"].at(-1);
  const res = response();
  await handler({ query: { limit: "50" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.readOnly, true);
  assert.equal(res.body.postingEnabled, false);
  assert.equal(res.body.financialBalancesChanged, false);
  assert.equal(res.body.memberWalletsChanged, false);
  assert.equal(res.body.journals[0].amount_kes, "5000");
  assert.equal(res.body.accounts[0].account_code, "CAMPAIGN-CASH");
  assert.equal(calls.length, 2);
  assert.match(calls[0].sql, /ORDER BY j\.created_at DESC/);
  assert.match(calls[0].sql, /LIMIT \$2/);
  assert.deepEqual(calls[0].params, [null, 50]);
  assert.doesNotMatch(calls.map(x => x.sql).join("\n"), /\b(INSERT|UPDATE|DELETE)\b/i);
});

test("ledger inspector scopes to a valid campaign and reports failures safely", async () => {
  const id = "22222222-2222-4222-8222-222222222222";
  const pool = { query: async () => { throw Object.assign(new Error("db failure"), { code: "XX000" }); } };
  const handler = harness(pool)["GET /api/admin/advertiser/finance-ledger"].at(-1);
  const res = response();
  await handler({ query: { campaignId: id } }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.readOnly, true);
});

test("ledger inspector is admin-authenticated and contains no posting or wallet mutation path", () => {
  const source = fs.readFileSync("campaign-finance-ledger-inspector.js", "utf8");
  assert.match(source, /auth, admin/);
  assert.match(source, /postingEnabled: false/);
  assert.match(source, /financialBalancesChanged: false/);
  assert.doesNotMatch(source, /INSERT INTO|UPDATE |DELETE FROM|wallet_transactions|campaign_reserve/);
});
