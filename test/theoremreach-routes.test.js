const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { verifyTheoremReachUrl, verifyTheoremReachEvent } = require("../theoremreach-routes");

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

test("verifies event webhook using registered URL, raw body and configured digest", () => {
  const eventUrl = publicUrl + "/api/providers/theoremreach/events";
  const raw = Buffer.from(JSON.stringify({ event_type: "reversal", reversed_transactions: ["txn-1"] }));
  const secretKey = secret;
  const signature = crypto.createHash("sha3-256").update(eventUrl).update(raw).update(secretKey).digest("hex");
  const req = { originalUrl: "/api/providers/theoremreach/events?enc=" + signature, body: raw };
  const env = { WORKHUB_PUBLIC_URL: publicUrl, THEOREMREACH_URL_ENCRYPTION: "SHA3-256" };
  assert.equal(verifyTheoremReachEvent(req, secretKey, env), true);
  assert.equal(verifyTheoremReachEvent({ ...req, body: Buffer.from(raw.toString() + " ") }, secretKey, env), false);
  assert.equal(verifyTheoremReachEvent(req, secretKey, { ...env, THEOREMREACH_URL_ENCRYPTION: "UNSUPPORTED" }), false);
});
