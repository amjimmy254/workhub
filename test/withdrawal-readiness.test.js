"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { isWithdrawalConfigurationReady } = require("../finance-routes");

const secret = "whsec_" + Buffer.alloc(32, 7).toString("base64");
const ready = {
  WORKHUB_WITHDRAWALS_ENABLED: "true",
  PALPLUSS_B2C_FEES_CONFIRMED: "true",
  WORKHUB_PALPLUSS_PAYOUTS_AUTHORIZED: "true",
  PALPLUSS_API_KEY: "workhub-test-key",
  PALPLUSS_WEBHOOK_SECRET: secret,
  WORKHUB_PUBLIC_URL: "https://workhub.co.ke",
  PALPLUSS_API_BASE_URL: "https://api.palpluss.com/v1"
};

test("withdrawals stay unavailable unless every authorization switch is enabled", () => {
  assert.equal(isWithdrawalConfigurationReady({...ready, WORKHUB_WITHDRAWALS_ENABLED: "false"}), false);
  assert.equal(isWithdrawalConfigurationReady({...ready, PALPLUSS_B2C_FEES_CONFIRMED: "false"}), false);
  assert.equal(isWithdrawalConfigurationReady({...ready, WORKHUB_PALPLUSS_PAYOUTS_AUTHORIZED: "false"}), false);
});

test("withdrawals require WORKHUB-specific provider credentials and callback configuration", () => {
  assert.equal(isWithdrawalConfigurationReady({...ready, PALPLUSS_API_KEY: ""}), false);
  assert.equal(isWithdrawalConfigurationReady({...ready, PALPLUSS_WEBHOOK_SECRET: ""}), false);
  assert.equal(isWithdrawalConfigurationReady({...ready, WORKHUB_PUBLIC_URL: ""}), false);
});

test("withdrawals reject malformed secrets and non-HTTPS provider URLs", () => {
  assert.equal(isWithdrawalConfigurationReady({...ready, PALPLUSS_WEBHOOK_SECRET: "whsec_short"}), false);
  assert.equal(isWithdrawalConfigurationReady({...ready, WORKHUB_PUBLIC_URL: "http://workhub.co.ke"}), false);
  assert.equal(isWithdrawalConfigurationReady({...ready, PALPLUSS_API_BASE_URL: "http://api.palpluss.com/v1"}), false);
});

test("withdrawals become ready only when every prerequisite is valid", () => {
  assert.equal(isWithdrawalConfigurationReady(ready), true);
});
