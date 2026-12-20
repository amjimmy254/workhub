"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  providerConnectionStatus,
  parseCpagripPostback,
  cpagripTransactionId
} = require("../provider-routes");

const trackingId = "a".repeat(48);

test("CPAGrip remains unavailable until redeemable-reward approval is explicitly recorded", () => {
  const pending = providerConnectionStatus({});
  assert.equal(pending.cpagrip.status, "pending_approval");
  assert.equal(pending.cpagrip.canLaunch, false);

  const approvedButDisabled = providerConnectionStatus({
    WORKHUB_CPAGRIP_REDEEMABLE_REWARDS_APPROVED: "true",
    CPAGRIP_POSTBACK_PASSWORD: "test-secret"
  });
  assert.equal(approvedButDisabled.cpagrip.status, "credentials_required");
  assert.equal(approvedButDisabled.cpagrip.canLaunch, false);
});

test("CPAGrip can launch only with approval, enable flag, numeric wall ID and postback password", () => {
  const status = providerConnectionStatus({
    WORKHUB_CPAGRIP_REDEEMABLE_REWARDS_APPROVED: "true",
    WORKHUB_CPAGRIP_ENABLED: "true",
    CPAGRIP_WALL_ID: "1924649",
    CPAGRIP_POSTBACK_PASSWORD: "test-secret"
  });
  assert.equal(status.cpagrip.status, "configured");
  assert.equal(status.cpagrip.canLaunch, true);
  assert.equal(JSON.stringify(status).includes("test-secret"), false);
});

test("CPAGrip postback parser accepts valid form fields and rejects malformed values", () => {
  assert.deepEqual(parseCpagripPostback({
    tracking_id: trackingId,
    offer_id: "offer-123",
    payout: "0.99"
  }), {
    trackingId,
    offerId: "offer-123",
    payout: 0.99
  });

  for (const payload of [
    {tracking_id: "short", offer_id: "offer-123", payout: "0.99"},
    {tracking_id: trackingId, offer_id: "", payout: "0.99"},
    {tracking_id: trackingId, offer_id: "offer-123", payout: "-1.00"},
    {tracking_id: trackingId, offer_id: "offer-123", payout: "NaN"},
    {tracking_id: trackingId, offer_id: "offer-123", payout: "0"}
  ]) assert.equal(parseCpagripPostback(payload), null);
});

test("CPAGrip conversion identity is stable for duplicates and isolated by member", () => {
  const first = cpagripTransactionId("member-a", "offer-123");
  assert.equal(first, cpagripTransactionId("member-a", "offer-123"));
  assert.notEqual(first, cpagripTransactionId("member-b", "offer-123"));
  assert.notEqual(first, cpagripTransactionId("member-a", "offer-456"));
  assert.match(first, /^[a-f0-9]{64}$/);
});
