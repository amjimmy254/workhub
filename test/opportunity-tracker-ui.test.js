"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");

test("member workspace exposes a private opportunity tracker tab", () => {
  assert.match(html, /data-tab="tracker">My opportunity tracker/);
  assert.match(html, /id="tabTracker"/);
  assert.match(html, /id="opportunityTrackerForm"/);
  assert.match(html, /id="opportunityTrackerList"/);
  assert.match(html, /Private to your account/);
});

test("opportunity tracker supports saving, listing and updating application progress", () => {
  assert.match(html, /api\("\/api\/opportunity-tracker"/);
  assert.match(html, /method:"POST",body:JSON\.stringify\(payload\)/);
  assert.match(html, /method:"PATCH",body:JSON\.stringify/);
  assert.match(html, /function loadOpportunityTracker\(/);
  assert.match(html, /function renderOpportunityTracker\(/);
});

test("opportunity tracker includes source, optional application link, deadline and status", () => {
  for (const field of ["sourceUrl", "applicationUrl", "deadline", "notes"]) {
    assert.match(html, new RegExp('name="' + field + '"'));
  }
  for (const status of ["saved", "preparing", "applied", "interview", "offer", "rejected", "withdrawn", "closed"]) {
    assert.match(html, new RegExp('"' + status + '"'));
  }
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
});

test("tracker controls have responsive layout styles and live status feedback", () => {
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(html, /wh-tracker-card/);
  assert.match(html, /wh-tracker-fields/);
});
