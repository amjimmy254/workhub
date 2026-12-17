"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { isSafeProviderOffer } = require("../provider-routes");

test("accepts ordinary free work and survey offers", () => {
  assert.equal(isSafeProviderOffer(["Complete a survey", "Share your opinion", "Survey"]), true);
});

test("blocks explicit deposits, purchases, and pay-to-enter language", () => {
  for (const phrase of [
    "Deposit KSh 100 to unlock the reward",
    "Make a purchase to complete this offer",
    "Pay to join this campaign",
    "Registration fee required",
    "Activation fee applies",
    "Paid membership required",
    "Buy now and earn points"
  ]) assert.equal(isSafeProviderOffer([phrase]), false, phrase);
});

test("blocks unsafe instructions even when the offer title looks harmless", () => {
  assert.equal(isSafeProviderOffer(["Earn rewards", "Instructions: pay an entry fee before starting"]), false);
});

test("supports arrays of provider categories and instructions", () => {
  assert.equal(isSafeProviderOffer(["Partner task", ["Surveys", "Finance deposit"], ["Complete steps"]]), false);
});
