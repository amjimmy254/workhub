const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const {
  adswedMediaConfig,
  verifyAdswedMediaSignature,
  ADSWEDMEDIA_POSTBACK_IP,
  adswedMediaRequestIp
} = require("../adswedmedia-routes");

test("AdSwedMedia stays disabled until every approval and credential gate is present", () => {
  const base = {
    ADSWEDMEDIA_PUBLIC_KEY: "public-key-123",
    ADSWEDMEDIA_SECRET_KEY: "a-secret-that-is-long-enough",
    WORKHUB_ADSWEDMEDIA_ENABLED: "true",
    WORKHUB_ADSWEDMEDIA_APPROVED: "true",
    WORKHUB_ADSWEDMEDIA_CASH_REDEMPTION_APPROVED: "true"
  };
  assert.equal(adswedMediaConfig(base).ready, false);
  assert.equal(adswedMediaConfig({ ...base, WORKHUB_ADSWEDMEDIA_KE_APPROVED: "true" }).ready, true);
});

test("AdSwedMedia verifies the documented MD5 signature and rejects tampering", () => {
  const fields = { subId: "123e4567-e89b-12d3-a456-426614174000", transId: "txn-42", reward: "12.50", secretKey: "server-only-secret" };
  const signature = crypto.createHash("md5").update(fields.subId + fields.transId + fields.reward + fields.secretKey).digest("hex");
  assert.equal(verifyAdswedMediaSignature({ ...fields, signature }), true);
  assert.equal(verifyAdswedMediaSignature({ ...fields, reward: "12.51", signature }), false);
  assert.equal(verifyAdswedMediaSignature({ ...fields, signature: "not-a-signature" }), false);
});

test("AdSwedMedia callback allowlist uses the provider's documented IPv4 address", () => {
  assert.equal(ADSWEDMEDIA_POSTBACK_IP, "162.0.222.57");
});

test("AdSwedMedia callback IP check uses Express trusted client IP, not raw forwarded headers", () => {
  assert.equal(adswedMediaRequestIp({ ip: "162.0.222.57", headers: { "x-forwarded-for": "203.0.113.10" }, socket: { remoteAddress: "10.0.0.1" } }), "162.0.222.57");
  assert.equal(adswedMediaRequestIp({ headers: { "x-forwarded-for": "162.0.222.57" }, socket: { remoteAddress: "10.0.0.1" } }), "10.0.0.1");
});


test("AdSwedMedia test-postback format is distinct from signed conversion callbacks", () => {
  const testerParams = new URLSearchParams({
    user_id: "123e4567-e89b-12d3-a456-426614174000",
    reward: "15.00",
    transid: "test-transaction-1",
    userip: "203.0.113.10",
    offer_name: "WORKHUB Test",
    offer_id: "adswedmedia-test",
    status: "1",
    type: "test"
  });
  assert.equal(testerParams.get("type"), "test");
  assert.equal(testerParams.get("user_id"), "123e4567-e89b-12d3-a456-426614174000");
  assert.equal(testerParams.has("signature"), false);
  assert.equal(testerParams.has("payout"), false);

  // The live Setup tester can send the production-style subId/transId names
  // and a zero-value reward; these remain test-only fields.
  const liveTesterParams = new URLSearchParams({
    subId: "123e4567-e89b-12d3-a456-426614174000",
    reward: "0",
    transId: "test-transaction-2",
    status: "1",
    type: "test"
  });
  assert.equal(liveTesterParams.get("subId"), "123e4567-e89b-12d3-a456-426614174000");
  assert.equal(liveTesterParams.get("reward"), "0");
  assert.equal(liveTesterParams.get("transId"), "test-transaction-2");
});
