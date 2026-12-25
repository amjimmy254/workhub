const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { verifyTheoremReachUrl, verifyTheoremReachEvent, registerTheoremReach } = require("../theoremreach-routes");

const secret = "theoremreach-test-secret";
const publicUrl = "https://workhub.co.ke";
const path = "/api/providers/theoremreach/callback?user_id=11111111-1111-4111-8111-111111111111&tx_id=txn-1&reward=70&currency=1.00";
const signedUrl = publicUrl + path;
const digest = crypto.createHmac("sha1", secret).update(signedUrl).digest();

function request(hash) {
  return { originalUrl: path + "&hash=" + hash };
}

test("accepts a valid hex HMAC-SHA1 callback", () => {
  assert.equal(verifyTheoremReachUrl(request(digest.toString("hex")), secret, publicUrl), true);
});

test("accepts a valid URL-safe Base64 HMAC-SHA1 callback", () => {
  const hash = digest.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  assert.equal(verifyTheoremReachUrl(request(hash), secret, publicUrl), true);
});

test("rejects a modified callback URL", () => {
  assert.equal(verifyTheoremReachUrl({ originalUrl: path.replace("reward=70", "reward=700") + "&hash=" + digest.toString("hex") }, secret, publicUrl), false);
});

test("rejects a missing signature or secret", () => {
  assert.equal(verifyTheoremReachUrl({ originalUrl: path }, secret, publicUrl), false);
  assert.equal(verifyTheoremReachUrl(request(digest.toString("hex")), "", publicUrl), false);
});

test("verifies event webhook using TheoremReach HMAC-SHA1 URL signature (body is not signed)", () => {
  const eventUrl = publicUrl + "/api/providers/theoremreach/events";
  const raw = "/api/providers/theoremreach/events?enc_salt=event-123";
  const digest = crypto.createHmac("sha1", secret).update(publicUrl + raw).digest("base64")
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  const req = { originalUrl: raw + "&hash=" + digest, body: Buffer.from('{"event_type":"reversal"}') };
  const env = { WORKHUB_PUBLIC_URL: publicUrl, THEOREMREACH_EVENT_URL: eventUrl };
  assert.equal(verifyTheoremReachEvent(req, secret, env), true);
  assert.equal(verifyTheoremReachEvent({ ...req, originalUrl: raw.replace("event-123","event-456") + "&hash=" + digest }, secret, env), false);
  assert.equal(verifyTheoremReachEvent({ ...req, originalUrl: raw + "&hash=bad" }, secret, env), false);
  assert.equal(verifyTheoremReachEvent(req, "", env), false);
});


test("processes the documented nested publisher reversal event using transaction_id", async () => {
  const old = {
    secret: process.env.THEOREMREACH_SECRET_KEY,
    eventUrl: process.env.THEOREMREACH_EVENT_URL,
    hashParam: process.env.THEOREMREACH_EVENT_HASH_PARAM,
    encryption: process.env.THEOREMREACH_URL_ENCRYPTION,
    publicUrl: process.env.WORKHUB_PUBLIC_URL
  };
  process.env.THEOREMREACH_SECRET_KEY = secret;
  process.env.THEOREMREACH_EVENT_URL = publicUrl + "/api/providers/theoremreach/events";
  process.env.THEOREMREACH_EVENT_HASH_PARAM = "enc";
  process.env.THEOREMREACH_URL_ENCRYPTION = "SHA3-256";
  process.env.WORKHUB_PUBLIC_URL = publicUrl;
  const handlers = {};
  const app = { post: (path, fn) => { handlers[path] = fn; }, get: () => {} };
  const calls = [];
  const pool = {};
  const tx = async fn => fn({ query: async (sql, args) => {
    calls.push({ sql, args });
    if (sql.includes("SELECT * FROM provider_leads")) return { rows: [{ id: "lead-1", status: "provider_confirmed" }] };
    return { rows: [] };
  }});
  registerTheoremReach(app, { pool, tx });
  const body = Buffer.from(JSON.stringify({ data: {
    api_key: "app", user_id: "member", external_transaction_id: "session-1",
    event_type: "reversal",
    reversed_transactions: [{ transaction_id: "txn-original", amount_in_dollars: "0.04", amount_in_currency: "70" }]
  }}));
  const registered = process.env.THEOREMREACH_EVENT_URL;
  const unsignedUrl = "/api/providers/theoremreach/events?enc_salt=event-456";
  const hash = crypto.createHmac("sha1", secret).update(publicUrl + unsignedUrl).digest("base64")
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  const req = { originalUrl: unsignedUrl + "&hash=" + hash, body };
  const res = {
    statusCode: 200, status(n) { this.statusCode = n; return this; },
    type() { return this; }, send(value) { this.body = value; return this; }
  };
  await handlers["/api/providers/theoremreach/events"](req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, "ok");
  assert.ok(calls.some(x => x.sql.includes("provider_transaction_id=$1") && x.args[0] === "txn-original"));
  assert.ok(calls.some(x => x.sql.includes("UPDATE provider_leads SET status=$1")));
  for (const [key, value] of Object.entries({
    THEOREMREACH_SECRET_KEY: old.secret, THEOREMREACH_EVENT_URL: old.eventUrl,
    THEOREMREACH_EVENT_HASH_PARAM: old.hashParam, THEOREMREACH_URL_ENCRYPTION: old.encryption,
    WORKHUB_PUBLIC_URL: old.publicUrl
  })) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});

test("acknowledges a ban event without changing lead or wallet state", async () => {
  const oldSecret = process.env.THEOREMREACH_SECRET_KEY;
  const oldUrl = process.env.THEOREMREACH_EVENT_URL;
  const oldHashParam = process.env.THEOREMREACH_EVENT_HASH_PARAM;
  const oldEncryption = process.env.THEOREMREACH_URL_ENCRYPTION;
  process.env.THEOREMREACH_SECRET_KEY = secret;
  process.env.THEOREMREACH_EVENT_URL = publicUrl + "/api/providers/theoremreach/events";
  process.env.THEOREMREACH_EVENT_HASH_PARAM = "enc";
  process.env.THEOREMREACH_URL_ENCRYPTION = "SHA3-256";
  const handlers = {};
  const app = { post: (path, fn) => { handlers[path] = fn; }, get: () => {} };
  let queryCount = 0;
  registerTheoremReach(app, { pool: {}, tx: async fn => fn({ query: async () => { queryCount++; return { rows: [] }; } }) });
  const body = Buffer.from(JSON.stringify({ data: { event_type: "ban", user_id: "member", ban_reason: "fraudulent_behavior" } }));
  const unsignedUrl = "/api/providers/theoremreach/events?enc_salt=event-ban";
  const hash = crypto.createHmac("sha1", secret).update(publicUrl + unsignedUrl).digest("base64")
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  const res = { statusCode: 200, status(n) { this.statusCode=n; return this; }, type() { return this; }, send(v) { this.body=v; return this; } };
  await handlers["/api/providers/theoremreach/events"]({ originalUrl: unsignedUrl+"&hash="+hash, body }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, "ok");
  assert.equal(queryCount, 0);
  for (const [key, value] of Object.entries({
    THEOREMREACH_SECRET_KEY: oldSecret, THEOREMREACH_EVENT_URL: oldUrl,
    THEOREMREACH_EVENT_HASH_PARAM: oldHashParam, THEOREMREACH_URL_ENCRYPTION: oldEncryption
  })) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});


test("TheoremReach launch is blocked without cash-redemption and combined-wall approval", async () => {
  const keys = ["WORKHUB_THEOREMREACH_APPROVED","WORKHUB_THEOREMREACH_CASH_REDEMPTION_APPROVED","WORKHUB_THEOREMREACH_AGGREGATION_APPROVED","THEOREMREACH_APP_ID","THEOREMREACH_API_KEY","THEOREMREACH_SECRET_KEY","THEOREMREACH_PLACEMENT_ID"];
  const old = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  Object.assign(process.env, {
    WORKHUB_THEOREMREACH_APPROVED: "true",
    WORKHUB_THEOREMREACH_CASH_REDEMPTION_APPROVED: "false",
    WORKHUB_THEOREMREACH_AGGREGATION_APPROVED: "false",
    THEOREMREACH_APP_ID: "app-test",
    THEOREMREACH_API_KEY: "api-test",
    THEOREMREACH_SECRET_KEY: secret,
    THEOREMREACH_PLACEMENT_ID: "287b9b34-7ce5-4cdf-afe5-3b96b3caba5b"
  });
  const handlers = {};
  const app = { get: (path, ...args) => { handlers["GET " + path] = args[args.length - 1]; }, post: (path, ...args) => { handlers["POST " + path] = args[args.length - 1]; } };
  registerTheoremReach(app, { pool: { query: async () => ({ rows: [] }) }, tx: async fn => fn({ query: async () => ({ rows: [] }) }), auth: (req,res,next) => next() });
  const res = { statusCode: 200, status(n) { this.statusCode=n; return this; }, json(v) { this.body=v; return this; } };
  await handlers["POST /api/my/theoremreach-wall"]({ user: { id: "11111111-1111-4111-8111-111111111111" }, body: { consentAccepted: true } }, res);
  assert.equal(res.statusCode, 503);
  for (const key of keys) {
    if (old[key] === undefined) delete process.env[key]; else process.env[key] = old[key];
  }
});

test("creates a signed TheoremReach entry URL bound to the authenticated WORKHUB member", async () => {
  const keys = ["WORKHUB_THEOREMREACH_APPROVED","WORKHUB_THEOREMREACH_CASH_REDEMPTION_APPROVED","WORKHUB_THEOREMREACH_AGGREGATION_APPROVED","THEOREMREACH_APP_ID","THEOREMREACH_API_KEY","THEOREMREACH_SECRET_KEY","THEOREMREACH_PLACEMENT_ID"];
  const old = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  Object.assign(process.env, {
    WORKHUB_THEOREMREACH_APPROVED: "true",
    WORKHUB_THEOREMREACH_CASH_REDEMPTION_APPROVED: "true",
    WORKHUB_THEOREMREACH_AGGREGATION_APPROVED: "true",
    THEOREMREACH_APP_ID: "app-test",
    THEOREMREACH_API_KEY: "api-test",
    THEOREMREACH_SECRET_KEY: secret,
    THEOREMREACH_PLACEMENT_ID: "287b9b34-7ce5-4cdf-afe5-3b96b3caba5b"
  });
  const handlers = {};
  const inserts = [];
  const app = { get: (path, ...args) => { handlers["GET " + path] = args[args.length - 1]; }, post: (path, ...args) => { handlers["POST " + path] = args[args.length - 1]; } };
  const pool = { query: async (sql, args) => { inserts.push({sql,args}); return { rows: [] }; } };
  registerTheoremReach(app, { pool, tx: async fn => fn({ query: pool.query }), auth: (req,res,next) => next() });
  const req = { user: { id: "11111111-1111-4111-8111-111111111111" } };
  const res = { statusCode: 200, status(n) { this.statusCode=n; return this; }, json(v) { this.body=v; return this; } };
  await handlers["POST /api/my/theoremreach-wall"]({ ...req, body: { consentAccepted: true } },res);
  assert.equal(res.statusCode, 200);
  const target = new URL(res.body.url);
  assert.equal(target.hostname, "theoremreach.com");
  assert.equal(target.pathname, "/respondent_entry/direct");
  assert.equal(target.searchParams.get("api_key"), "api-test");
  assert.equal(target.searchParams.get("user_id"), req.user.id);
  assert.equal(target.searchParams.get("external_id"), req.user.id);
  assert.equal(target.searchParams.get("exchange_rate"), "70");
  assert.equal(target.searchParams.get("placement_id"), "287b9b34-7ce5-4cdf-afe5-3b96b3caba5b");
  assert.ok(target.searchParams.get("transaction_id"));
  assert.ok(target.searchParams.get("hash"));
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0].args[0], target.searchParams.get("transaction_id"));
  assert.equal(inserts[0].args[1], req.user.id);
  for (const key of keys) {
    if (old[key] === undefined) delete process.env[key]; else process.env[key] = old[key];
  }
});
