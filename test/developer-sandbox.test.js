const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const { ensureDeveloperSandboxSchema, registerDeveloperSandbox } = require("../developer-routes");

function harness(pool) {
  const routes = {};
  const app = {
    get: (path, ...handlers) => routes["GET " + path] = handlers,
    post: (path, ...handlers) => routes["POST " + path] = handlers
  };
  const json = (res, data, status = 200) => { res.statusCode = status; res.body = data; return res; };
  const pass = (req, res, next) => next();
  registerDeveloperSandbox(app, { pool, auth: pass, json });
  return routes;
}
function response() { return { statusCode: 200, body: null }; }
function signedBody(overrides = {}) {
  const payload = {
    eventId: "sbx_event_123456789",
    clickReference: "WH-SBX-click_123456789",
    conversionEvent: "registration",
    ...overrides
  };
  const testSecret = "sandbox-only-test-secret-with-at-least-32-chars";
  const signature = crypto.createHmac("sha256", testSecret)
    .update(JSON.stringify({ eventId: payload.eventId, clickReference: payload.clickReference, conversionEvent: payload.conversionEvent }))
    .digest("hex");
  return { ...payload, testSecret, signature };
}
const requestRow = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", request_reference: "WH-ADV-123", business_name: "Example Co", status: "approved" };
const originReq = body => ({ body, user: { id: "member-1" }, get: name => name === "origin" ? "https://workhub.co.ke" : "workhub.co.ke" });

test("sandbox schema stores only scoped synthetic event metadata", async () => {
  const queries = [];
  await ensureDeveloperSandboxSchema({ query: async sql => { queries.push(sql); return { rows: [] }; } });
  const schema = queries.join("\n");
  assert.match(schema, /UNIQUE\s*\(advertiser_request_id, event_id\)/);
  assert.match(schema, /UNIQUE\s*\(advertiser_request_id, event_id\)/);
  assert.match(schema, /UNIQUE\s*\(advertiser_request_id, event_id\)/);
  assert.match(schema, /UNIQUE\s*\(advertiser_request_id, event_id\)/);
  assert.doesNotMatch(schema, /test_secret|signature|wallet_transactions|campaign_conversions/i);
});

test("sandbox callback accepts a correctly signed synthetic event for an approved advertiser", async () => {
  const inserted = [];
  const pool = { query: async (sql, args) => {
    if (sql.includes("FROM advertiser_campaign_requests")) return { rows: [requestRow] };
    if (sql.includes("INSERT INTO advertiser_sandbox_events")) { inserted.push(args); return { rowCount: 1, rows: [{ event_id: args[2], conversion_event: args[4], result: "accepted", created_at: "now" }] }; }
    throw new Error("Unexpected query: " + sql);
  }};
  const handler = harness(pool)["POST /api/my/developer/sandbox/callback-test"].at(-1);
  const res = response();
  await handler(originReq(signedBody()), res);
  assert.equal(res.statusCode, 202);
  assert.equal(res.body.environment, "sandbox");
  assert.equal(res.body.productionDataChanged, false);
  assert.equal(inserted.length, 1);
  assert.equal(inserted[0][0], requestRow.id);
  assert.equal(inserted[0][1], "member-1");
  assert.equal(inserted[0][3].length, 64);
});

test("sandbox callback rejects production click references before database access", async () => {
  const pool = { query: async () => { throw new Error("Database must not be queried"); } };
  const handler = harness(pool)["POST /api/my/developer/sandbox/callback-test"].at(-1);
  const res = response();
  await handler(originReq(signedBody({ clickReference: "WHCLK-production-reference-123456" })), res);
  assert.equal(res.statusCode, 400);
});

test("sandbox callback rejects invalid signatures before database access", async () => {
  const pool = { query: async () => { throw new Error("Database must not be queried"); } };
  const handler = harness(pool)["POST /api/my/developer/sandbox/callback-test"].at(-1);
  const body = signedBody();
  body.signature = "0".repeat(64);
  const res = response();
  await handler(originReq(body), res);
  assert.equal(res.statusCode, 401);
});

test("sandbox callback is restricted to approved advertiser accounts", async () => {
  const pool = { query: async sql => sql.includes("FROM advertiser_campaign_requests") ? { rows: [{ ...requestRow, status: "reviewing" }] } : { rows: [], rowCount: 0 } };
  const handler = harness(pool)["POST /api/my/developer/sandbox/callback-test"].at(-1);
  const res = response();
  await handler(originReq(signedBody()), res);
  assert.equal(res.statusCode, 403);
});

test("sandbox callback requires same-origin HTTPS requests", async () => {
  const pool = { query: async () => { throw new Error("Database must not be queried"); } };
  const handler = harness(pool)["POST /api/my/developer/sandbox/callback-test"].at(-1);
  const req = originReq(signedBody());
  req.get = name => name === "origin" ? "http://evil.example" : "workhub.co.ke";
  const res = response();
  await handler(req, res);
  assert.equal(res.statusCode, 403);
});

test("sandbox route contains no production attribution, wallet or settlement writes", () => {
  const source = fs.readFileSync("developer-routes.js", "utf8");
  assert.doesNotMatch(source, /INSERT INTO campaign_clicks|INSERT INTO campaign_conversions|UPDATE wallets|wallet_transactions|campaign_finance_journals|payment_transactions/i);
  assert.match(source, /ON CONFLICT\(advertiser_request_id,event_id\) DO NOTHING/);
  assert.match(source, /timingSafeEqual/);
  assert.match(source, /click_reference_hash/);
});
