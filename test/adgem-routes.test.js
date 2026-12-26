"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { adGemConfig, verifyAdGemSignature, registerAdGem } = require("../adgem-routes");

const secret = "adgem-test-postback-key";
const appId = "workhub-app-123";
const memberId = "11111111-1111-4111-8111-111111111111";
const sign = body => crypto.createHmac("sha256", secret).update(body).digest("hex");

test("AdGem configuration requires both app ID and postback key", () => {
  assert.deepEqual(adGemConfig({}), { postbackKey: "", appId: "" });
  assert.equal(adGemConfig({ ADGEM_POSTBACK_KEY: secret, ADGEM_APP_ID: appId }).appId, appId);
});

test("verifies AdGem v3 HMAC-SHA256 over the exact raw JSON body", () => {
  const body = Buffer.from(JSON.stringify({ request_id: "req-1" }));
  assert.equal(verifyAdGemSignature(body, sign(body), secret), true);
  assert.equal(verifyAdGemSignature(body, sign(body), "wrong"), false);
  assert.equal(verifyAdGemSignature(Buffer.from(body.toString() + " "), sign(body), secret), false);
  assert.equal(verifyAdGemSignature(body, "", secret), false);
});

test("stores a valid AdGem reward once and acknowledges retries without wallet credit", async () => {
  const old = { ADGEM_POSTBACK_KEY: process.env.ADGEM_POSTBACK_KEY, ADGEM_APP_ID: process.env.ADGEM_APP_ID };
  process.env.ADGEM_POSTBACK_KEY = secret;
  process.env.ADGEM_APP_ID = appId;
  try {
    const handlers = {};
    const app = { post(path, ...args) { handlers["POST " + path] = args[args.length - 1]; } };
    const rows = new Set();
    let inserts = 0;
    const pool = { query: async (sql, args = []) => {
      if (sql.includes("SELECT id FROM members")) return { rowCount: 1, rows: [{ id: memberId }] };
      if (sql.includes("INSERT INTO provider_leads")) {
        const key = args[0];
        if (!rows.has(key)) { rows.add(key); inserts++; }
        return { rowCount: 1, rows: [] };
      }
      throw new Error("Unexpected database query");
    }};
    registerAdGem(app, { pool });
    const payload = {
      request_id: "req-1", timestamp: Math.floor(Date.now() / 1000),
      data: { app_id: appId, campaign_id: "campaign-1", player_id: memberId, amount: 150,
        payout: 1.5, payout_cents: 150, conversion_id: "conversion-1",
        conversion_type: "reward", offer_id: "offer-1", offer_name: "Complete a learning activity",
        country: "KE", all_goals_completed: true }
    };
    const rawBody = Buffer.from(JSON.stringify(payload));
    const makeRes = () => ({ statusCode: 200, status(n) { this.statusCode = n; return this; },
      json(value) { this.body = value; return this; } });
    const handler = handlers["POST /api/webhooks/adgem"];
    const req = { body: rawBody, get(name) { return name === "Signature" ? sign(rawBody) : ""; } };
    const first = makeRes();
    await handler(req, first);
    assert.equal(first.statusCode, 200);
    const retryPayload = { ...payload, request_id: "req-2", timestamp: Math.floor(Date.now() / 1000) };
    const retryBody = Buffer.from(JSON.stringify(retryPayload));
    const retry = makeRes();
    await handler({ body: retryBody, get(name) { return name === "Signature" ? sign(retryBody) : ""; } }, retry);
    assert.equal(retry.statusCode, 200);
    assert.equal(inserts, 1, "conversion_id deduplication prevents duplicate lead records");
  } finally {
    if (old.ADGEM_POSTBACK_KEY === undefined) delete process.env.ADGEM_POSTBACK_KEY;
    else process.env.ADGEM_POSTBACK_KEY = old.ADGEM_POSTBACK_KEY;
    if (old.ADGEM_APP_ID === undefined) delete process.env.ADGEM_APP_ID;
    else process.env.ADGEM_APP_ID = old.ADGEM_APP_ID;
  }
});

test("rejects invalid signatures, mismatched app IDs and stale requests", async () => {
  const old = { ADGEM_POSTBACK_KEY: process.env.ADGEM_POSTBACK_KEY, ADGEM_APP_ID: process.env.ADGEM_APP_ID };
  process.env.ADGEM_POSTBACK_KEY = secret;
  process.env.ADGEM_APP_ID = appId;
  try {
    const handlers = {};
    const app = { post(path, ...args) { handlers[path] = args[args.length - 1]; } };
    const pool = { query: async () => { throw new Error("must not reach database"); } };
    registerAdGem(app, { pool });
    const base = { request_id: "req", timestamp: Math.floor(Date.now() / 1000), data: {
      app_id: appId, campaign_id: "c1", player_id: memberId, amount: 10, payout: 1,
      conversion_id: "conv", conversion_type: "reward"
    }};
    const makeRes = () => ({ statusCode: 200, status(n) { this.statusCode=n; return this; }, json(v) { this.body=v; return this; } });
    const call = async payload => {
      const body = Buffer.from(JSON.stringify(payload)), res = makeRes();
      await handlers["/api/webhooks/adgem"]({ body, get: name => name === "Signature" ? sign(body) : "" }, res);
      return res;
    };
    assert.equal((await call({ ...base, data: { ...base.data, app_id: "wrong" } })).statusCode, 403);
    assert.equal((await call({ ...base, timestamp: 1 })).statusCode, 400);
    const body = Buffer.from(JSON.stringify(base)), bad = makeRes();
    await handlers["/api/webhooks/adgem"]({ body, get: () => "0".repeat(64) }, bad);
    assert.equal(bad.statusCode, 401);
  } finally {
    if (old.ADGEM_POSTBACK_KEY === undefined) delete process.env.ADGEM_POSTBACK_KEY;
    else process.env.ADGEM_POSTBACK_KEY = old.ADGEM_POSTBACK_KEY;
    if (old.ADGEM_APP_ID === undefined) delete process.env.ADGEM_APP_ID;
    else process.env.ADGEM_APP_ID = old.ADGEM_APP_ID;
  }
});
