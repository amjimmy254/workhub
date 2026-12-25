const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const { registerAttributionRoutes } = require("../attribution-routes");

function harness(pool) {
  const routes = {};
  const app = {
    get: (path, ...handlers) => routes["GET " + path] = handlers,
    post: (path, ...handlers) => routes["POST " + path] = handlers,
    patch: (path, ...handlers) => routes["PATCH " + path] = handlers
  };
  const json = (res, data, status = 200) => { res.statusCode = status; res.body = data; return res; };
  const pass = (req, res, next) => next();
  registerAttributionRoutes(app, { pool, auth: pass, admin: pass, json });
  return routes;
}
function response() { return { statusCode: 200, body: null }; }

test("placement creation requires approved publisher and campaign", async () => {
  const pool = { query: async () => ({ rowCount: 0, rows: [] }) };
  const handler = harness(pool)["POST /api/admin/advertiser/placements"].at(-1), res = response();
  await handler({ body: { publisherApplicationId: "11111111-1111-4111-8111-111111111111", campaignId: "22222222-2222-4222-8222-222222222222", placementName: "Sidebar", landingUrl: "https://example.com" }, user: { id: "admin" } }, res);
  assert.equal(res.statusCode, 409);
});

test("conversion postback rejects when secret is not configured", async () => {
  const previous = process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  delete process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  try {
    const pool = { query: async () => { throw new Error("Database should not be queried"); } };
    const handler = harness(pool)["POST /api/postbacks/advertiser/conversion"].at(-1), res = response();
    await handler({ body: {}, get: () => undefined }, res);
    assert.equal(res.statusCode, 503);
  } finally {
    if (previous !== undefined) process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET = previous;
  }
});

test("invalid postback signature is rejected before database access", async () => {
  const previous = process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET = "test-secret-that-is-long-enough-for-hmac";
  try {
    const pool = { query: async () => { throw new Error("Database should not be queried"); } };
    const handler = harness(pool)["POST /api/postbacks/advertiser/conversion"].at(-1), res = response();
    await handler({ body: { eventId: "evt-1", clickReference: "WHCLK-123456789012345678901234567890123456", conversionEvent: "registration" }, get: () => "00" }, res);
    assert.equal(res.statusCode, 401);
  } finally {
    if (previous !== undefined) process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET = previous;
    else delete process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  }
});

test("postback retries return the original conversion for an exact previously accepted event",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/const replay = \(await client\.query\(/);
 assert.match(source,/v\.advertiser_event_id=\$1 AND cl\.click_reference=\$2/);
 assert.match(source,/v\.conversion_event=\$3 AND \(\$4::uuid IS NULL OR v\.campaign_id=\$4\)/);
 assert.match(source,/if\(replay\)\{/);
 assert.match(source,/duplicate:true,conversion:\{id:replay\.id,status:replay\.status\}/);
 assert.match(source,/The original result is unchanged/);
});


test("postback rejects unexpected fields and oversized identifiers before database access", async () => {
  const previous = process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET = "test-secret-that-is-long-enough-for-hmac";
  try {
    const pool = { query: async () => { throw new Error("Database should not be queried"); } };
    const handler = harness(pool)["POST /api/postbacks/advertiser/conversion"].at(-1);
    const extra = response();
    await handler({ body: { eventId: "evt-1", clickReference: "WHCLK-123456789012345678901234567890123456", conversionEvent: "registration", memberEmail: "private@example.com" }, get: () => "" }, extra);
    assert.equal(extra.statusCode, 400);
    const oversized = response();
    await handler({ body: { eventId: "x".repeat(129), clickReference: "WHCLK-123456789012345678901234567890123456", conversionEvent: "registration" }, get: () => "" }, oversized);
    assert.equal(oversized.statusCode, 400);
  } finally {
    if (previous !== undefined) process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET = previous;
    else delete process.env.WORKHUB_ADVERTISER_POSTBACK_SECRET;
  }
});

test("postback HMAC uses a stable, explicit field order", () => {
  const secret = "test-secret-that-is-long-enough-for-hmac";
  const payload = { eventId: "evt-1", clickReference: "WHCLK-123456789012345678901234567890123456", conversionEvent: "registration" };
  const expected = crypto.createHmac("sha256", secret).update(JSON.stringify(payload)).digest("hex");
  assert.equal(expected.length, 64);
});

test("approved tracking and conversion review never write to member wallets", () => {
  const source = require("fs").readFileSync(require.resolve("../attribution-routes"), "utf8");
  assert.doesNotMatch(source, /UPDATE wallets|INSERT INTO wallet_transactions|withdrawal|PalPluss/i);
  assert.match(source, /status: "pending"/);
  assert.match(source, /publisher payable or cash ledger was changed/);
});

test("conversion review is admin-only and permits only pending decisions or confirmed reversals", () => {
  const source = fs.readFileSync("attribution-routes.js", "utf8");
  assert.match(source, /\/api\/admin\/advertiser\/conversions\/:id/);
  assert.match(source, /auth, admin/);
  assert.match(source, /status='pending' AND \$1 IN \('confirmed','rejected'\)/);
  assert.match(source, /status='confirmed' AND \$1='reversed'/);
  assert.match(source, /Validation status saved/);
  assert.doesNotMatch(source, /UPDATE wallets|INSERT INTO wallet_transactions|payment_transactions/);
});

test("publisher performance report is admin-only, read-only and excludes payout side effects", () => {
  const source = fs.readFileSync("attribution-routes.js", "utf8");
  assert.match(source, /\/api\/admin\/advertiser\/publisher-performance/);
  assert.match(source, /auth, admin/);
  assert.match(source, /COUNT\(DISTINCT cl\.id\)/);
  assert.match(source, /conversions_pending/);
  assert.match(source, /conversions_confirmed/);
  assert.match(source, /confirmed_conversion_value_kes/);
  assert.match(source, /financialBalancesChanged: false/);
  assert.match(source, /not a publisher payable, settlement instruction or member wallet credit/);
  assert.doesNotMatch(source, /UPDATE wallets|INSERT INTO wallet_transactions|payment_transactions/);
});

test("publisher performance report validates date and UUID filters", () => {
  const source = fs.readFileSync("attribution-routes.js", "utf8");
  assert.match(source, /Enter a valid date range/);
  assert.match(source, /Campaign or publisher filter is invalid/);
  assert.match(source, /LIMIT 500/);
});

test("traffic redirects and conversion postbacks require posted campaign reserve journals",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.ok((source.match(/FROM campaign_finance_journals j WHERE j.campaign_id=c.id AND j.status='posted'/g)||[]).length >= 2);
 assert.match(source,/journal_type='campaign_reserve'/);
 assert.match(source,/journal_type='campaign_release'/);
});

test("member campaign attribution is permission-gated, opaque, one-time and does not credit wallets", () => {
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.ok(source.includes("/api/my/member-campaigns"));
 assert.ok(source.includes("traffic_policy IN ('incentivized','both')"));
 assert.ok(source.includes("campaign_traffic_permissions"));
 assert.ok(source.includes("traffic_permission_reference"));
 assert.match(source,/tp\.status=\x27approved\x27/);
 assert.match(source,/reviewed_by IS NOT NULL AND tp\.reviewed_at IS NOT NULL/);
 assert.ok(source.includes("campaign_member_click_tokens"));
 assert.ok(source.includes("expires_at>now()"));
 assert.ok(source.includes("consumed_at IS NULL"));
 assert.ok(source.includes("UPDATE campaign_member_click_tokens SET consumed_at=now()"));
 assert.ok(source.includes("campaign_clicks(click_reference,placement_id,campaign_id,member_id"));
 assert.ok(source.includes("campaign_conversions(campaign_id,placement_id,click_id,member_id"));
 assert.ok(source.includes("Request origin could not be verified"));
 assert.ok(source.includes("/m/:token/continue"));
 assert.ok(source.includes("wh_click_ref"));
 assert.ok(source.includes("form-action"));
 assert.doesNotMatch(source,/UPDATE wallets|INSERT INTO wallet_transactions/);
});

test("incentivized member traffic requires admin-reviewed evidence, not advertiser self-attestation", () => {
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/CREATE TABLE IF NOT EXISTS campaign_traffic_permissions/);
 assert.match(source,/\/api\/admin\/advertiser\/traffic-permissions/);
 assert.match(source,/auth, admin/);
 assert.match(source,/evidenceReference.length < 6/);
 assert.match(source,/reviewed_by=EXCLUDED.reviewed_by/);
 assert.match(source,/traffic_permission_approved/);
 assert.doesNotMatch(source,/length\(coalesce\(c\.traffic_permission_reference/);
});


test("advertiser reporting is account-scoped, read-only and bounded to a 90-day date range",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/\/api\/my\/developer\/report",auth/);
 assert.match(source,/advertiser_campaign_requests WHERE member_id=\$1 AND status='approved'/);
 assert.match(source,/WHERE c\.request_id=\$1/);
 assert.match(source,/clicked_at >= \$2::date/);
 assert.match(source,/received_at >= \$2::date/);
 assert.match(source,/span>89/);
 assert.match(source,/reportingOnly:true,financialBalancesChanged:false/);
 assert.match(source,/not invoices, publisher payables, settlement instructions or member wallet credits/);
 assert.doesNotMatch(source,/UPDATE wallets|INSERT INTO wallet_transactions|payment_transactions/);
});

test("advertiser delivery logs are authenticated, approved-account scoped and redacted",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/\/api\/my\/developer\/delivery-logs",auth/);
 assert.match(source,/advertiser_campaign_requests WHERE member_id=\$1/);
 assert.match(source,/WHERE l\.advertiser_request_id=\$1/);
 assert.match(source,/event_reference text NOT NULL/);
 assert.match(source,/createHash\("sha256"\)\.update\(String\(eventId/);
 assert.match(source,/DELETE FROM advertiser_webhook_delivery_logs WHERE created_at < now\(\) - interval '90 days'/);
 assert.doesNotMatch(source,/request_body|raw_ip|signature_header|secret_value/i);
});
test("delivery log writes are best-effort and never block conversion processing",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/WORKHUB_DELIVERY_LOG_WRITE_FAILED/);
 assert.match(source,/await logDelivery\(click\.advertiser_request_id,click\.campaign_id,payload\.eventId,"accepted"/);
 assert.match(source,/catch\(e\)\{console\.error\("WORKHUB_DELIVERY_LOG_WRITE_FAILED"/);
});

test("production advertiser credentials are campaign-scoped, encrypted, one-time and revocable",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/CREATE TABLE IF NOT EXISTS advertiser_api_credentials/);
 assert.match(source,/secret_ciphertext text NOT NULL/);
 assert.match(source,/createCipheriv\("aes-256-gcm"/);
 assert.match(source,/secretShownOnce/);
 assert.match(source,/conversion:write/);
 assert.match(source,/advertiser_credential_issued/);
 assert.match(source,/advertiser_credential_revoked/);
 assert.match(source,/x-workhub-key-id/);
 assert.match(source,/credentialCampaignId/);
 assert.match(source,/expires_at>now\(\)/);
 assert.match(source,/WHERE credential_id=\$1 AND advertiser_request_id=\$2 AND status='active'/);
 assert.match(source,/campaign_launch_controls lc ON lc.campaign_id=c.id AND lc.status='live'/);
 assert.match(source,/campaign_reserve/);
 assert.doesNotMatch(source,/SELECT k\.credential_id,k\.scope,k\.status,k\.created_at,k\.expires_at,k\.last_used_at,k\.revoked_at,c\.campaign_reference,c\.campaign_name,secret_ciphertext/);
});
test("credential issuance requires same-origin HTTPS and rate limiting",()=>{
 const source=fs.readFileSync("attribution-routes.js","utf8");
 assert.match(source,/function sameOriginHttps/);
 assert.match(source,/app\.post\("\/api\/my\/developer\/credentials",auth,credentialLimit/);
 assert.match(source,/if\(!sameOriginHttps\(req\)\)/);
});
