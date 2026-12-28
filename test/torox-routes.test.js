const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { toroxConfig, verifyToroxPostback, parseToroxPostback, isToroxPostbackTest, getToroxRequestIp } = require("../torox-routes");

const key = "test-placement-secret";
const uid = "123e4567-e89b-12d3-a456-426614174000";
const oid = "offer-123";
const sig = crypto.createHash("md5").update(oid + "-" + uid + "-" + key).digest("hex");
const config = { placementKey: key, currencyName: "KSh" };

test("verifies Torox MD5 postback signature", () => {
  assert.equal(verifyToroxPostback({ offerId: oid, userId: uid, signature: sig, placementKey: key }), true);
  assert.equal(verifyToroxPostback({ offerId: oid, userId: uid, signature: sig, placementKey: "wrong" }), false);
});

test("parses a valid KSh conversion without exposing credentials", () => {
  const event = parseToroxPostback({
    conversion_id: "100", oid, user_id: uid, amount: "91", payout: "1",
    currency_name: "KSh", o_name: "Test offer", sig
  }, config);
  assert.equal(event.transactionId, "100");
  assert.equal(event.amount, 91);
  assert.equal(event.payoutUsd, 1);
  assert.equal(event.userId, uid);
  assert.equal(event.raw.signature_verified, true);
  assert.equal(JSON.stringify(event).includes(key), false);
});

test("rejects invalid signature, non-KES currency and malformed member IDs", () => {
  assert.throws(() => parseToroxPostback({
    id: "conversion-1", oid, user_id: uid, amount: "91", payout: "1",
    currency_name: "KSh", o_name: "Test offer", sig: "0".repeat(32)
  }, config), /signature/i);
  assert.throws(() => parseToroxPostback({
    id: "conversion-1", oid, user_id: uid, amount: "91", payout: "1",
    currency_name: "USD", o_name: "Test offer", sig
  }, config), /parameters/i);
  assert.throws(() => parseToroxPostback({
    id: "conversion-1", oid, user_id: "123", amount: "91", payout: "1",
    currency_name: "KSh", o_name: "Test offer", sig
  }, config), /parameters/i);
});

test("recognizes only Torox tester callbacks and not a real conversion ID", () => {
  assert.equal(isToroxPostbackTest({ conversion_id: "100" }), true);
  assert.equal(isToroxPostbackTest({ id: "100", o_name: "Postback Tester" }), true);
  assert.equal(isToroxPostbackTest({ id: "100", o_name: "A real offer" }), false);
  assert.equal(isToroxPostbackTest({ id: "100", conversion_id: "100" }), false);
  assert.equal(isToroxPostbackTest({ conversion_id: "101" }), false);
});


test("uses Render forwarded client IP ahead of its internal proxy address", () => {
  assert.equal(getToroxRequestIp({ headers: { "x-forwarded-for": "44.212.211.226, 10.25.36.213" }, ip: "10.25.36.213" }), "44.212.211.226");
  assert.equal(getToroxRequestIp({ headers: {}, ip: "44.212.211.226" }), "44.212.211.226");
  assert.equal(getToroxRequestIp({ headers: { "x-forwarded-for": "not-an-ip" }, ip: "10.25.36.213" }), "10.25.36.213");
});
