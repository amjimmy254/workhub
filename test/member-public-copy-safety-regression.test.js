"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const publicDir = path.join(__dirname, "..", "public");
const memberPages = ["help.html", "online-tasks-kenya.html", "paid-surveys-kenya.html"];
const copy = memberPages.map(file => fs.readFileSync(path.join(publicDir, file), "utf8")).join("\n");

test("member-facing opportunity guidance does not expose diagnostics or private endpoints", () => {
  for (const pattern of [
    /stack\\s*trace/i,
    /internal\\s+(?:admin\\s+)?endpoint/i,
    /https?:\\/\\/(?:localhost|127\\.0\\.0\\.1|10\\.\\d+\\.\\d+\\.\\d+)/i,
    /(?:secret|token|password)\\s*[:=]\\s*["'][^"']{8,}/i,
    /admin-only\\s+(?:workflow|instruction|diagnostic)/i,
    /raw\\s+(?:provider\\s+)?exception/i
  ]) assert.doesNotMatch(copy, pattern);
});

test("member payment guidance preserves material limitations in plain language", () => {
  const help = fs.readFileSync(path.join(publicDir, "help.html"), "utf8");
  assert.match(help, /Withdrawals may be temporarily unavailable/i);
  assert.match(help, /pending reward is still being reviewed or confirmed/i);
  assert.match(help, /Only available earnings count towards withdrawal eligibility/i);
  assert.match(help, /displayed minimum amount, destination requirements, applicable fees/i);
  assert.doesNotMatch(help, /(?:webhook|API key|environment variable|B2C payout)/i);
});

test("partner inventory guidance does not promise availability by a deadline", () => {
  const help = fs.readFileSync(path.join(publicDir, "help.html"), "utf8");
  const tasks = fs.readFileSync(path.join(publicDir, "online-tasks-kenya.html"), "utf8");
  assert.match(help, /cannot promise when a particular opportunity will return/i);
  assert.match(tasks, /cannot guarantee that a campaign will appear/i);
});
