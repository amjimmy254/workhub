const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { canonicalJson, verifyOffersV2Callback } = require("../rapidoreach-offers-v2-routes");

const secret = "development-test-secret-never-used-in-production";
const body = { callbackType: "REWARD_PENDING", transactionId: "sandbox-tx-1", amount: 10 };
const timestamp = new Date().toISOString();
const nonce = "abcdef0123456789abcdef0123456789";
const signature = crypto.createHmac("sha256", secret)
  .update(timestamp + "." + nonce + "." + canonicalJson(body), "utf8").digest("hex");
const makeReq = (overrides = {}) => {
  const headers = {
    "X-RapidReach-Key-Id": "dev-key-123",
    "X-RapidReach-Timestamp": timestamp,
    "X-RapidReach-Nonce": nonce,
    "X-RapidReach-Signature": signature,
    "Idempotency-Key": "sandbox-event-1",
    ...overrides
  };
  return { body, get: name => headers[name] || "" };
};

test("verifies a single configured development secret when provider Key ID is supplied", () => {
  assert.equal(verifyOffersV2Callback(makeReq(), {
    RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET: secret
  }), true);
});

test("enforces configured Key ID when one is explicitly set", () => {
  assert.equal(verifyOffersV2Callback(makeReq(), {
    RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET: secret,
    RAPIDOREACH_OFFERS_V2_CALLBACK_KEY_ID: "dev-key-123"
  }), true);
  assert.equal(verifyOffersV2Callback(makeReq(), {
    RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET: secret,
    RAPIDOREACH_OFFERS_V2_CALLBACK_KEY_ID: "different-key"
  }), false);
});

test("rejects missing Key ID, invalid signatures, and missing secret", () => {
  assert.equal(verifyOffersV2Callback(makeReq({ "X-RapidReach-Key-Id": "" }), {
    RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET: secret
  }), false);
  assert.equal(verifyOffersV2Callback(makeReq({ "X-RapidReach-Signature": "0".repeat(64) }), {
    RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET: secret
  }), false);
  assert.equal(verifyOffersV2Callback(makeReq(), {}), false);
});


const { registerRapidReachOffersV2 } = require("../rapidoreach-offers-v2-routes");

function registerMockRoutes() {
  const handlers = { get: {}, post: {} };
  const app = {
    get(path, ...args) { handlers.get[path] = args[args.length - 1]; },
    post(path, ...args) { handlers.post[path] = args[args.length - 1]; }
  };
  registerRapidReachOffersV2(app, {
    pool: { query: async () => ({ rowCount: 1, rows: [] }) },
    tx: async fn => fn({ query: async () => ({ rowCount: 1, rows: [{ id: 1 }] }) }),
    json: (res, data, status = 200) => ({ status, data }),
    auth: (_req, _res, next) => next()
  });
  return handlers;
}

function mockResponse() {
  return { statusCode: 200, status(code) { this.statusCode = code; return this; } };
}

test("Offers V2 status remains disabled until the explicit approval switch is enabled", () => {
  const prior = process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED;
  delete process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED;
  try {
    const handlers = registerMockRoutes();
    const result = handlers.get["/api/my/rapidoreach-offers-v2/status"]({ user: { id: "member-1" } }, mockResponse());
    assert.equal(result.data.enabled, false);
    assert.equal(result.data.placementStatus, "pending_provider_approval");
  } finally {
    if (prior === undefined) delete process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED;
    else process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED = prior;
  }
});

test("Offers V2 session refuses to create a session before placement approval", async () => {
  const prior = process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED;
  delete process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED;
  const originalFetch = global.fetch;
  let fetchCalled = false;
  global.fetch = async () => { fetchCalled = true; throw new Error("fetch must not run"); };
  try {
    const handlers = registerMockRoutes();
    const result = await handlers.post["/api/my/rapidoreach-offers-v2/session"](
      { user: { id: "member-1" }, body: { consentAccepted: true } }, mockResponse()
    );
    assert.equal(result.status, 503);
    assert.equal(fetchCalled, false);
  } finally {
    global.fetch = originalFetch;
    if (prior === undefined) delete process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED;
    else process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED = prior;
  }
});

test("Offers V2 session requires explicit consent after approval", async () => {
  const prior = process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED;
  process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED = "true";
  process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_APPROVED = "true";
  process.env.WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED = "true";
  const originalFetch = global.fetch;
  let fetchCalled = false;
  global.fetch = async () => { fetchCalled = true; throw new Error("fetch must not run"); };
  try {
    const handlers = registerMockRoutes();
    const result = await handlers.post["/api/my/rapidoreach-offers-v2/session"](
      { user: { id: "member-1" }, body: { consentAccepted: false } }, mockResponse()
    );
    assert.equal(result.status, 400);
    assert.equal(fetchCalled, false);
  } finally {
    global.fetch = originalFetch;
    if (prior === undefined) delete process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED;
    else process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED = prior;
  }
});

test("Offers V2 session binds the authenticated member and rejects non-provider hosted URLs", async () => {
  const prior = process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED;
  process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED = "true";
  process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_APPROVED = "true";
  process.env.WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED = "true";
  const originalFetch = global.fetch;
  let requestBody;
  let consentArgs;
  global.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return { ok: true, json: async () => ({ hostedOfferwallUrl: "https://evil.example/steal" }) };
  };
  try {
    const handlers = registerMockRoutes();
    const pool = { query: async (...args) => { consentArgs = args; return { rowCount: 1 }; } };
    const app = { get() {}, post(path, ...args) { if (path.endsWith("/session")) this.session = args[args.length - 1]; } };
    registerRapidReachOffersV2(app, {
      pool, tx: async fn => fn({ query: async () => ({ rowCount: 1, rows: [] }) }),
      json: (res, data, status = 200) => ({ status, data }), auth: (_req, _res, next) => next()
    });
    const result = await app.session({ user: { id: "11111111-1111-4111-8111-111111111111" }, body: { consentAccepted: true } }, mockResponse());
    assert.equal(requestBody.externalUserId, "11111111-1111-4111-8111-111111111111");
    assert.equal(requestBody.placementId, "plc_rSesc066qjp");
    assert.equal(requestBody.adSlotId, "slot_ikt1ThqEVGf");
    assert.equal(requestBody.packageBundleOrDomain, "workhub.co.ke");
    assert.equal(consentArgs[1][0], "11111111-1111-4111-8111-111111111111");
    assert.equal(result.status, 502);
  } finally {
    global.fetch = originalFetch;
    if (prior === undefined) delete process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED;
    else process.env.WORKHUB_RAPIDOREACH_OFFERS_V2_ENABLED = prior;
  }
});


test("Offers V2 callback rejects mismatched placement, slot, schema and currency", async () => {
  const { registerRapidReachOffersV2 } = require("../rapidoreach-offers-v2-routes");
  const callbackSecret = "callback-test-secret";
  const timestampNow = new Date().toISOString();
  let databaseTouched = false;
  const app = { get() {}, post(path, ...args) { if (path.endsWith("/callback")) this.callback = args[args.length - 1]; } };
  registerRapidReachOffersV2(app, {
    pool: { query: async () => { databaseTouched = true; return { rowCount: 1, rows: [{ id: "11111111-1111-4111-8111-111111111111" }] }; } },
    tx: async fn => fn({ query: async () => ({ rowCount: 1, rows: [{ id: 1 }] }) }),
    json: (res, data, status = 200) => ({ status, data }),
    auth: (_req, _res, next) => next()
  });
  const payload = {
    schemaVersion: "2.0.0", callbackType: "REWARD_CONFIRMED", transactionId: "rr-tx-1",
    originalTransactionId: null, placementId: "plc_rSesc066qjp", adSlotId: "slot_ikt1ThqEVGf",
    externalUserId: "11111111-1111-4111-8111-111111111111", campaignId: "campaign-1",
    virtualAmountMinorUnits: 50, virtualCurrency: "Coins", usdPayoutMicros: 750000,
    status: "CONFIRMED", sandbox: true, occurredAt: timestampNow
  };
  const invoke = async changes => {
    const body = { ...payload, ...changes };
    const nonce = crypto.randomBytes(16).toString("hex");
    const signature = crypto.createHmac("sha256", callbackSecret)
      .update(timestampNow + "." + nonce + "." + canonicalJson(body), "utf8").digest("hex");
    const headers = {
      "X-RapidReach-Key-Id": "test-key", "X-RapidReach-Timestamp": timestampNow,
      "X-RapidReach-Nonce": nonce, "X-RapidReach-Signature": signature,
      "Idempotency-Key": "test-event-" + nonce
    };
    return app.callback({ body, get: name => headers[name] || "" }, mockResponse());
  };
  const prior = process.env.RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET;
  process.env.RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET = callbackSecret;
  try {
    assert.equal((await invoke({ placementId: "wrong-placement" })).status, 400);
    assert.equal((await invoke({ adSlotId: "wrong-slot" })).status, 400);
    assert.equal((await invoke({ schemaVersion: "1.0.0" })).status, 400);
    assert.equal((await invoke({ virtualCurrency: "KSh" })).status, 400);
    assert.equal(databaseTouched, false);
  } finally {
    if (prior === undefined) delete process.env.RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET;
    else process.env.RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET = prior;
  }
});


test("Offers V2 callback rejects a reused transaction or idempotency key with a different payload", async () => {
  const callbackSecret = "callback-conflict-test-secret";
  const timestampNow = new Date().toISOString();
  const originalPayload = {
    schemaVersion: "2.0.0", callbackType: "REWARD_CONFIRMED", transactionId: "rr-conflict-tx",
    originalTransactionId: null, placementId: "plc_rSesc066qjp", adSlotId: "slot_ikt1ThqEVGf",
    externalUserId: "11111111-1111-4111-8111-111111111111", campaignId: "campaign-1",
    virtualAmountMinorUnits: 50, virtualCurrency: "Coins", usdPayoutMicros: 750000,
    status: "CONFIRMED", sandbox: true, occurredAt: timestampNow
  };
  const storedPayload = { ...originalPayload, virtualAmountMinorUnits: 75 };
  const app = { get() {}, post(path, ...args) { if (path.endsWith("/callback")) this.callback = args[args.length - 1]; } };
  registerRapidReachOffersV2(app, {
    pool: { query: async () => ({ rowCount: 1, rows: [{ id: originalPayload.externalUserId }] }) },
    tx: async fn => fn({ query: async sql => {
      if (String(sql).includes("INSERT INTO rapidoreach_offers_v2_nonces")) return { rowCount: 1, rows: [{ nonce: "nonce" }] };
      if (String(sql).includes("INSERT INTO rapidoreach_offers_v2_events")) return { rowCount: 0, rows: [] };
      if (String(sql).includes("SELECT id,payload FROM rapidoreach_offers_v2_events")) return { rowCount: 1, rows: [{ id: 42, payload: storedPayload }] };
      return { rowCount: 0, rows: [] };
    } }),
    json: (res, data, status = 200) => ({ status, data }),
    auth: (_req, _res, next) => next()
  });
  const nonce = crypto.randomBytes(16).toString("hex");
  const signature = crypto.createHmac("sha256", callbackSecret)
    .update(timestampNow + "." + nonce + "." + canonicalJson(originalPayload), "utf8").digest("hex");
  const headers = {
    "X-RapidReach-Key-Id": "test-key", "X-RapidReach-Timestamp": timestampNow,
    "X-RapidReach-Nonce": nonce, "X-RapidReach-Signature": signature,
    "Idempotency-Key": "test-conflict-key"
  };
  const prior = process.env.RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET;
  process.env.RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET = callbackSecret;
  try {
    const result = await app.callback({ body: originalPayload, get: name => headers[name] || "" }, mockResponse());
    assert.equal(result.status, 409);
    assert.match(result.data.error, /different payload/i);
  } finally {
    if (prior === undefined) delete process.env.RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET;
    else process.env.RAPIDOREACH_OFFERS_V2_CALLBACK_SECRET = prior;
  }
});
