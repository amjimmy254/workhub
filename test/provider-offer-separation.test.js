"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const workspace = fs.readFileSync(path.join(__dirname, "..", "public", "workspace-ui.js"), "utf8");
const legacyHome = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");

test("partner offers and surveys have a separate member destination", () => {
  assert.match(workspace, /id="wh-providers"/);
  assert.match(workspace, /data-wh="providers"/);
  assert.match(workspace, /OPTIONAL PARTNER EXPERIENCES/);
  assert.match(workspace, /id="whTheoremReachCard"/);
  assert.match(workspace, /id="whRapidReachCard"/);
  assert.match(workspace, /id="whCpagripCard"/);
});

test("WORKHUB assignment board does not contain a paid-surveys task category or launcher", () => {
  assert.doesNotMatch(workspace, /selectedCategory==="Surveys"/);
  assert.doesNotMatch(workspace, /whTaskFindSurveys/);
  assert.doesNotMatch(legacyHome, /theoremReachJob/);
  assert.doesNotMatch(legacyHome, /SURVEY TASK/);
});
