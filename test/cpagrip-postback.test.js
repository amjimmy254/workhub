"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  cpagripConfig,
  cpagripEventId,
  verifyCpagripPostback
} = require("../provider-routes");

test("CPAGrip stays disabled until explicit incentive approval and secure configuration", () => {
  assert.equal(cpagripConfig({}).ready, false);
  const pending = cpagripConfig({
    CPAGRIP_SCRIPT_ID: "1924649",
    WORKHUB_CPAGRIP_ENABLED: "true"
  });
  assert.equal(pending.ready, false);
  const ready = cpagripConfig({
    CPAGRIP_SCRIPT_ID: "1924649",
    WORKHUB_CPAGRIP_ENABLED: "true",
    WORKHUB_CPAGRIP_INCENTIVE_APPROVED: "true",
    WORKHUB_CPAGRIP_KE_APPROVED: "true",
    WORKHUB_CPAGRIP_CASH_REDEMPTION_APPROVED: "true",
    WORKHUB_CPAGRIP_NO_PAID_OFFERS_CONFIRMED: "true",
    CPAGRIP_POSTBACK_PASSWORD: "test-postback-secret-16"
  });
  assert.equal(ready.ready, true);
});

test("CPAGrip approvals and password allow simulator callbacks before wall launch is enabled", () => {
  const config = cpagripConfig({
    CPAGRIP_SCRIPT_ID: "1924649",
    WORKHUB_CPAGRIP_INCENTIVE_APPROVED: "true",
    WORKHUB_CPAGRIP_KE_APPROVED: "true",
    WORKHUB_CPAGRIP_CASH_REDEMPTION_APPROVED: "true",
    WORKHUB_CPAGRIP_NO_PAID_OFFERS_CONFIRMED: "true"
  });
  assert.equal(config.approved, true);
  assert.equal(config.ready, false);
});

test("CPAGrip requires a strong postback password before wall launch", () => {
  const common = {
    WORKHUB_CPAGRIP_ENABLED: "true",
    WORKHUB_CPAGRIP_INCENTIVE_APPROVED: "true",
    WORKHUB_CPAGRIP_KE_APPROVED: "true",
    WORKHUB_CPAGRIP_CASH_REDEMPTION_APPROVED: "true",
    WORKHUB_CPAGRIP_NO_PAID_OFFERS_CONFIRMED: "true"
  };
  assert.equal(cpagripConfig({...common,CPAGRIP_SCRIPT_ID:"1924649"}).ready, false);
  assert.equal(cpagripConfig({...common,CPAGRIP_SCRIPT_ID:"1924649",CPAGRIP_POSTBACK_PASSWORD:"short"}).ready, false);
  const secure = cpagripConfig({...common,CPAGRIP_SCRIPT_ID:"1924649",CPAGRIP_POSTBACK_PASSWORD:"test-postback-secret-16"});
  assert.equal(secure.callbackSecure, true);
  assert.equal(secure.ready, true);
  assert.equal(cpagripConfig({...common,CPAGRIP_SCRIPT_ID:"<script>",CPAGRIP_POSTBACK_PASSWORD:"test-postback-secret-16"}).ready, false);
});

test("CPAGrip retry key is stable and scoped to wall session, offer and payout", () => {
  const first = cpagripEventId("a".repeat(48),"offer-80","1.25");
  assert.equal(first, cpagripEventId("a".repeat(48),"offer-80","1.25"));
  assert.notEqual(first, cpagripEventId("b".repeat(48),"offer-80","1.25"));
  assert.notEqual(first, cpagripEventId("a".repeat(48),"offer-81","1.25"));
  assert.notEqual(first, cpagripEventId("a".repeat(48),"offer-80","1.50"));
  assert.match(first, /^cpagrip:[a-f0-9]{64}$/);
});

test("CPAGrip postback password comparison remains available when a password is configured", () => {
  assert.equal(verifyCpagripPostback("secret-value","secret-value"), true);
  assert.equal(verifyCpagripPostback("secret-value","wrong-value"), false);
  assert.equal(verifyCpagripPostback("",""), false);
});
