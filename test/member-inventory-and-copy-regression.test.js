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

test("partner inventory empty states explain eligibility and offer learning alternatives", () => {
  assert.match(workspace, /id="whProviderLearningFallback"/);
  assert.match(workspace, /No partner offers showing\?/);
  assert.match(workspace, /No eligible partner campaigns are available right now/);
  assert.match(workspace, /Partner opportunities vary by provider, location and eligibility/i);
  assert.match(workspace, /WORKHUB Academy, practical guides and official opportunity sources/i);
  assert.match(workspace, /does not guarantee that a campaign will appear/i);
});

test("partner campaign outages are distinct from an empty eligible list and include a retry", () => {
  const from = workspace.indexOf("async function loadPartnerCampaigns()");
  const to = workspace.indexOf("\nasync function loadTasks()", from);
  assert.ok(from >= 0 && to > from, "partner campaign loader should exist");
  const loader = workspace.slice(from, to);
  assert.match(loader, /No eligible partner campaigns are available right now/);
  assert.match(loader, /Partner opportunities are temporarily unavailable/);
  assert.match(loader, /Retry loading opportunities/);
  assert.doesNotMatch(loader, /error\.message/);
  assert.match(loader, /id="whPartnerCampaignRefresh"/);
});

test("provider launch errors do not expose raw exception messages", () => {
  const from = workspace.indexOf("async function loadProviders()");
  const to = workspace.indexOf("\nasync function ", from + 30);
  assert.ok(from >= 0 && to > from, "provider loader should exist");
  const loader = workspace.slice(from, to);
  assert.match(loader, /BitLabs could not be opened right now/);
  assert.match(loader, /Monlix offers could not be opened right now/);
  assert.match(loader, /PubScale tasks could not be opened right now/);
  assert.doesNotMatch(loader, /(?:error|e)\.message/);
});

test("member guides avoid internal integration, credential and payout-gating terminology", () => {
  const memberCopy = [help, tasks, surveys].join("\n");
  for (const term of [
    /PalPluss\s+B2C/i,
    /webhook\s+secret/i,
    /callback\s+configuration/i,
    /provider\s+API/i,
    /payout\s+gate/i,
    /provider\s+credentials/i
  ]) assert.doesNotMatch(memberCopy, term);
  assert.match(surveys, /applicable reward conditions/i);
});

test("member opportunity refresh does not promise future inventory", () => {
  assert.match(tasks, /A refresh can check again, but cannot guarantee that a campaign will appear/i);
  assert.match(help, /cannot promise when a particular opportunity will return/i);
});
