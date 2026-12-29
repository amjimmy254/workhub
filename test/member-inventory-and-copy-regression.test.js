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
  assert.match(workspace, /No eligible partner campaigns are available right now/);
  assert.match(workspace, /vary by provider, location and eligibility/i);
  assert.match(workspace, /WORKHUB learning resources and practical guides/i);
  assert.match(workspace, /cannot guarantee that a campaign will appear/i);
  assert.match(workspace, /id="whPartnerCampaignRefresh"/);
});

test("partner loading errors are distinct from a genuinely empty eligible list", () => {
  assert.match(workspace, /Partner opportunities are temporarily unavailable/);
  assert.match(workspace, /could not retrieve the latest partner listings/i);
  assert.match(workspace, /Retry loading opportunities/);
  assert.match(workspace, /No eligible partner campaigns are available right now/);
});

test("member guides avoid internal integration, credential and payout-gating terminology", () => {
  const memberCopy = [help, tasks, surveys].join("\n");
  for (const term of [
    /PalPluss\\s+B2C/i,
    /webhook\\s+secret/i,
    /callback\\s+configuration/i,
    /provider\\s+API/i,
    /payout\\s+gate/i,
    /funding\\s+checks/i,
    /provider\\s+credentials/i
  ]) assert.doesNotMatch(memberCopy, term);
  assert.match(surveys, /applicable reward conditions/i);
});

test("member opportunity refresh does not promise future inventory", () => {
  assert.match(workspace, /a refresh does not guarantee that a campaign will appear/i);
  assert.match(help, /cannot promise when a particular opportunity will return/i);
});
