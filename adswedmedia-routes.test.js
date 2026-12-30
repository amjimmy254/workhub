const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const {
  adswedMediaConfig,
  verifyAdswedMediaSignature,
  ADSWEDMEDIA_POSTBACK_IP
} = require("./adswedmedia-routes");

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
