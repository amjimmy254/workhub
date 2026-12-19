"use strict";

function palplussB2cFee(amount) {
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new Error("PalPluss payout amount must be a positive whole-KSh amount.");
  }
  if (amount <= 49) return 6;
  if (amount <= 499) return 12;
  if (amount <= 999) return 18;
  if (amount <= 1499) return 23;
  if (amount <= 2499) return 30;
  if (amount <= 3499) return 33;
  if (amount <= 4999) return 40;
  if (amount <= 7499) return 50;
  if (amount <= 9999) return 55;
  if (amount <= 14999) return 65;
  if (amount <= 19999) return 85;
  if (amount <= 34999) return 110;
  if (amount <= 49999) return 150;
  if (amount <= 149999) return 170;
  if (amount <= 249999) return 200;
  return Math.round(amount * 0.02);
}

function calculateWithdrawalBreakdown(grossAmount) {
  if (!Number.isSafeInteger(grossAmount) || grossAmount < 800 || grossAmount > 100000) {
    throw new Error("The minimum withdrawal is KSh 800 and the maximum is KSh 100,000.");
  }
  const workhubFee = Math.round(grossAmount * 0.05);
  let payoutAmount = grossAmount - workhubFee;
  let palplussFee = palplussB2cFee(payoutAmount);

  // PalPluss charges depend on the amount sent. Recalculate until the
  // fee tier matches the final net payout amount.
  for (let i = 0; i < 10; i += 1) {
    const nextPayout = grossAmount - workhubFee - palplussFee;
    if (nextPayout < 1) throw new Error("The withdrawal amount is too small after fees.");
    const nextFee = palplussB2cFee(nextPayout);
    if (nextFee === palplussFee && nextPayout === payoutAmount) break;
    payoutAmount = nextPayout;
    palplussFee = nextFee;
  }

  // Ensure the returned fee and payout agree even at a tier boundary.
  palplussFee = palplussB2cFee(payoutAmount);
  payoutAmount = grossAmount - workhubFee - palplussFee;
  return {
    grossAmount,
    workhubFee,
    palplussFee,
    payoutAmount,
    totalFees: workhubFee + palplussFee
  };
}

module.exports = { palplussB2cFee, calculateWithdrawalBreakdown };
