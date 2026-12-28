const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const help = fs.readFileSync(path.join(__dirname, "../public/help.html"), "utf8");

test("Help Centre explains variable partner inventory and safe alternatives", () => {
  assert.match(help, /Partner opportunities vary by location, profile, eligibility and current provider inventory/i);
  assert.match(help, /temporarily be unavailable/i);
  assert.match(help, /learning resources, practical guides and online-safety information/i);
  assert.match(help, /cannot promise when a particular opportunity will return/i);
});

test("Help Centre does not advertise WORKHUB-funded internal reward assignments", () => {
  assert.doesNotMatch(help, /WORKHUB-created assignments|full reward budget|reserved from documented external business funds/i);
});

test("member payment guidance avoids internal implementation and credential language", () => {
  assert.match(help, /Withdrawals may be temporarily unavailable/i);
  assert.match(help, /displayed minimum amount, destination requirements, applicable fees/i);
  assert.doesNotMatch(help, /payout switch|PalPluss B2C|webhook secret|callback configuration|payout authorisation|provider credentials/i);
});

test("Help Centre preserves account and payment safety warnings", () => {
  assert.match(help, /Never share your password, M-Pesa PIN or one-time passcode/i);
  assert.match(help, /does not require members to deposit money/i);
});
