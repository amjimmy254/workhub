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
