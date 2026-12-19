"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { palplussB2cFee, calculateWithdrawalBreakdown } = require("../withdrawal-fees");

test("PalPluss B2C fee tiers match the published schedule", () => {
  assert.equal(palplussB2cFee(49), 6);
  assert.equal(palplussB2cFee(50), 12);
  assert.equal(palplussB2cFee(500), 18);
  assert.equal(palplussB2cFee(1000), 23);
  assert.equal(palplussB2cFee(5000), 50);
  assert.equal(palplussB2cFee(50000), 170);
});

test("KSh 1,000 gross withdrawal pays KSh 932 after both fees", () => {
  assert.deepEqual(calculateWithdrawalBreakdown(1000), {
    grossAmount: 1000,
    workhubFee: 50,
    palplussFee: 18,
    payoutAmount: 932,
    totalFees: 68
  });
});

test("fee and payout arithmetic balances for minimum and maximum withdrawals", () => {
  for (const amount of [800, 999, 1000, 1499, 1500, 2499, 2500, 9999, 100000]) {
    const result = calculateWithdrawalBreakdown(amount);
    assert.equal(result.grossAmount, result.workhubFee + result.palplussFee + result.payoutAmount);
    assert.equal(result.palplussFee, palplussB2cFee(result.payoutAmount));
    assert.ok(result.payoutAmount > 0);
  }
});

test("withdrawal quote rejects invalid amounts", () => {
  for (const amount of [799, 100001, 800.5, NaN]) {
    assert.throws(() => calculateWithdrawalBreakdown(amount));
  }
});
