"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = name => fs.readFileSync(path.join(__dirname, "..", "public", name), "utf8");
const help = read("help.html");
const tasks = read("online-tasks-kenya.html");
const surveys = read("paid-surveys-kenya.html");
const workspace = read("workspace-ui.js");

test("member-facing guides do not promise WORKHUB-funded internal assignments", () => {
  assert.doesNotMatch(tasks, /WORKHUB-created assignments|reward budgets funded/i);
  assert.match(tasks, /independent partners/i);
  assert.match(tasks, /official opportunity sources/i);
});

test("partner inventory empty state explains eligibility and offers learning alternatives", () => {
  assert.match(workspace, /id="whProviderLearningFallback"/);
  assert.match(workspace, /No partner offers showing\?/);
  assert.match(workspace, /Partner opportunities vary by provider, location and eligibility/i);
  assert.match(workspace, /build practical skills and explore official opportunity sources/i);
  assert.match(workspace, /does not guarantee that a new offer will appear/i);
});

test("partner loading errors are distinct from a genuinely empty eligible list", () => {
  assert.match(workspace, /No partner offers showing\?/);
  assert.match(workspace, /id="whProviderLearningFallback"/);
  assert.match(workspace, /role="status" aria-live="polite"/);
  assert.match(workspace, /temporarily unavailable/i);
});

test("member guides avoid internal integration, credential and payout-gating terminology", () => {
  const memberCopy = [help, tasks, surveys].join("\n");
  for (const term of [
    /PalPluss\s+B2C/i,
    /webhook\s+secret/i,
    /callback\s+configuration/i,
    /provider\s+API/i,
    /payout\s+gate/i,
    /funding\s+checks/i,
    /provider\s+credentials/i
  ]) assert.doesNotMatch(memberCopy, term);
  assert.match(surveys, /applicable reward conditions/i);
});

test("member opportunity refresh does not promise future inventory", () => {
  assert.match(workspace, /does not guarantee that a new offer will appear/i);
  assert.match(help, /cannot promise when a particular opportunity will return/i);
});
