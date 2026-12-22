const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const { verifyMoonetixPostback } = require("./moonetix-routes");

test("verifies Moonetix HMAC-SHA256 using exact raw reward string", () => {
  const secret = "test-postback-secret";
  const fields = { tx: "tx-123", user: "user-456", reward: "78", status: "1" };
  fields.hash = crypto.createHmac("sha256", secret)
    .update("tx-123:user-456:78:1")
    .digest("hex");
  assert.equal(verifyMoonetixPostback(fields, secret), true);
  assert.equal(verifyMoonetixPostback({ ...fields, reward: "78.0" }, secret), false);
  assert.equal(verifyMoonetixPostback({ ...fields, status: "2" }, secret), false);
  assert.equal(verifyMoonetixPostback(fields, "wrong-secret"), false);
});

test("rejects malformed and missing Moonetix signature fields", () => {
  assert.equal(verifyMoonetixPostback({ tx: "x", user: "u", reward: "1", status: "1", hash: "bad" }, "secret"), false);
  assert.equal(verifyMoonetixPostback({ tx: "", user: "u", reward: "1", status: "1", hash: "a".repeat(64) }, "secret"), false);
});
