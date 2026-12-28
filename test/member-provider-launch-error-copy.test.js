"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "..", "public", "workspace-ui.js"), "utf8");

function section(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert.notEqual(from, -1, "missing section start: " + start);
  assert.notEqual(to, -1, "missing section end: " + end);
  return source.slice(from, to);
}

test("RapidoReach offer and survey launch failures use member-safe messages", () => {
  const offers = section("async function loadRapidReachOffersV2()", "async function loadRapidReach()");
  const surveys = section("async function loadRapidReach()", "async function loadTheoremReach()");
  assert.match(offers, /RapidoReach offers could not be opened\. Please try again\./);
  assert.match(surveys, /RapidoReach surveys are temporarily unavailable\. Please try again\./);
  assert.doesNotMatch(offers + surveys, /(?:error|e)\.message/);
});

test("TheoremReach launch failures do not display provider exception details", () => {
  const provider = section("async function loadTheoremReach()", "async function loadCpagrip()");
  assert.match(provider, /TheoremReach surveys are temporarily unavailable\. Please try again later\./);
  assert.doesNotMatch(provider, /(?:error|e)\.message/);
});

test("CPAGrip launch failures do not display provider exception details", () => {
  const provider = section("async function loadCpagrip()", "let campaignPreviewCache");
  assert.match(provider, /CPAGrip offers could not be opened\. Please try again\./);
  assert.doesNotMatch(provider, /(?:error|e)\.message/);
});
