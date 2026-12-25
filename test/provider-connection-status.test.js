"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { providerConnectionStatus, memberProviderConnectionStatus } = require("../provider-routes");

test("provider statuses default to pending without credentials or approval", () => {
  const status = providerConnectionStatus({});
  for (const provider of ["monlix", "pubscale", "bitlabs", "timewall", "theoremreach", "rapidoreach"]) {
    assert.equal(status[provider].status, "pending_approval");
    assert.equal(status[provider].canLaunch, false);
  }
});

test("BitLabs cannot be marked ready without the explicit free-only confirmation", () => {
  const status = providerConnectionStatus({
    WORKHUB_BITLABS_ENABLED: "true",
    WORKHUB_BITLABS_APPROVED: "true",
    WORKHUB_BITLABS_CASH_REDEMPTION_APPROVED: "true",
    BITLABS_APP_TOKEN: "token",
    BITLABS_APP_SECRET: "BITLABS_PRIVATE_SENTINEL"
  });
  assert.equal(status.bitlabs.canLaunch, false);
  assert.equal(status.bitlabs.status, "pending_policy_confirmation");
});

test("configured provider credentials are reported without exposing secret values", () => {
  const status = providerConnectionStatus({
    WORKHUB_MONLIX_ENABLED: "true",
    WORKHUB_MONLIX_APPROVED: "true",
    WORKHUB_MONLIX_CASH_REDEMPTION_APPROVED: "true",
    MONLIX_APP_ID: "app",
    MONLIX_API_KEY: "key",
    MONLIX_SECRET_KEY: "MONLIX_PRIVATE_SENTINEL",
    WORKHUB_PUBSCALE_OFFERS_ENABLED: "true",
    WORKHUB_PUBSCALE_APPROVED: "true",
    WORKHUB_PUBSCALE_CASH_REDEMPTION_APPROVED: "true",
    PUBSCALE_OFFERWALL_APP_ID: "12345678",
    PUBSCALE_OFFERWALL_PUB_KEY: "PUBSCALE_PRIVATE_SENTINEL",
    WORKHUB_BITLABS_ENABLED: "true",
    WORKHUB_BITLABS_APPROVED: "true",
    WORKHUB_BITLABS_CASH_REDEMPTION_APPROVED: "true",
    WORKHUB_BITLABS_NO_PAID_OFFERS_CONFIRMED: "true",
    BITLABS_APP_TOKEN: "token",
    BITLABS_APP_SECRET: "secret"
  });
  assert.equal(status.monlix.canLaunch, true);
  assert.equal(status.pubscale.canLaunch, true);
  assert.equal(status.bitlabs.canLaunch, true);
  const serialized = JSON.stringify(status);
  for (const credential of ["MONLIX_PRIVATE_SENTINEL", "PUBSCALE_PRIVATE_SENTINEL", "BITLABS_PRIVATE_SENTINEL"]) {
    assert.equal(serialized.includes(credential), false, `provider status leaked ${credential}`);
  }
});

test("RapidoReach remains unavailable until cash-redemption permission and credentials are present", () => {
  const pending = providerConnectionStatus({
    WORKHUB_RAPIDOREACH_APPROVED: "true",
    RAPIDOREACH_APP_ID: "app",
    RAPIDOREACH_APP_KEY: "key",
    RAPIDOREACH_TRANSACTION_KEY: "transaction"
  });
  assert.equal(pending.rapidoreach.canLaunch, false);
  assert.equal(pending.rapidoreach.status, "pending_policy_confirmation");
  const approved = providerConnectionStatus({
    WORKHUB_RAPIDOREACH_APPROVED: "true",
    WORKHUB_RAPIDOREACH_CASH_REDEMPTION_APPROVED: "true",
    RAPIDOREACH_APP_ID: "app",
    RAPIDOREACH_APP_KEY: "key",
    RAPIDOREACH_TRANSACTION_KEY: "transaction"
  });
  assert.equal(approved.rapidoreach.canLaunch, true);
});

test("TimeWall approval and callback readiness are reported separately", () => {
  const pending = providerConnectionStatus({ TIMEWALL_SECRET_KEY: "secret" });
  assert.equal(pending.timewall.status, "pending_approval");
  assert.equal(pending.timewall.callbackConfigured, true);
  const approved = providerConnectionStatus({
    WORKHUB_TIMEWALL_APPROVED: "true",
    TIMEWALL_SECRET_KEY: "secret"
  });
  assert.equal(approved.timewall.status, "configured");
  assert.equal(approved.timewall.canLaunch, false);
});


test("member-facing provider status copy never exposes internal account categories", () => {
  const status = memberProviderConnectionStatus({});
  const serialized = JSON.stringify(status).toLowerCase();
  assert.equal(serialized.includes("publisher"), false);
  assert.equal(serialized.includes("advertiser"), false);
  for (const provider of Object.values(status)) {
    assert.match(provider.message, /not available yet/i);
  }
});

test("member-facing ready status uses neutral activity language", () => {
  const status = memberProviderConnectionStatus({
    WORKHUB_MONLIX_ENABLED: "true",
    WORKHUB_MONLIX_APPROVED: "true",
    WORKHUB_MONLIX_CASH_REDEMPTION_APPROVED: "true",
    MONLIX_APP_ID: "app",
    MONLIX_API_KEY: "key",
    MONLIX_SECRET_KEY: "secret"
  });
  assert.equal(status.monlix.canLaunch, true);
  assert.match(status.monlix.message, /^Available\./);
  assert.equal(JSON.stringify(status).toLowerCase().includes("publisher"), false);
  assert.equal(JSON.stringify(status).toLowerCase().includes("advertiser"), false);
});


test("member-facing BitLabs unavailable message uses neutral wording", () => {
  const source = require("node:fs").readFileSync(require.resolve("../provider-routes"), "utf8");
  const start = source.indexOf("function bitlabsWallUrl");
  const end = source.indexOf("function providerConnectionStatus", start);
  assert.ok(start >= 0 && end > start);
  const memberRoute = source.slice(start, end);
  assert.match(memberRoute, /This activity is not available yet/);
  assert.doesNotMatch(memberRoute, /publisher|advertiser/i);
});
