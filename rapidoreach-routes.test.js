const test = require("node:test");
const assert = require("node:assert/strict");

const { isRapidReachTestCallback } = require("./rapidoreach-routes");

test("recognises RapidoReach dashboard TEST_ transaction IDs", () => {
  assert.equal(isRapidReachTestCallback({ transactionId: "TEST_WH_001" }), true);
});

test("recognises legacy TEST- transaction IDs", () => {
  assert.equal(isRapidReachTestCallback({ transactionId: "TEST-WH-001" }), true);
});

test("recognises an explicitly flagged signed test callback", () => {
  assert.equal(isRapidReachTestCallback({ transactionId: "RR-123", test: "1" }), true);
});

test("does not classify a normal provider transaction as a test", () => {
  assert.equal(isRapidReachTestCallback({ transactionId: "RR-2026-000123" }), false);
});
