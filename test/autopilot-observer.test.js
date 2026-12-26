"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { inspectPageHtml } = require("../autopilot-observer");

test("observer identifies concrete mobile, title and heading issues", () => {
  const result = inspectPageHtml("<html><body><p>Welcome to our page</p></body></html>", "/sample");
  const codes = result.findings.map(item => item.code);
  assert.ok(codes.includes("missing_page_title"));
  assert.ok(codes.includes("missing_mobile_viewport"));
  assert.ok(codes.includes("missing_main_heading"));
  assert.equal(result.pathname, "/sample");
});

test("observer recognises a well-structured page and avoids those false positives", () => {
  const html = '<html><head><title>WORKHUB Digital Skills and Opportunities</title><meta name="description" content="Explore practical digital learning and opportunities."><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><h1>Explore digital opportunities</h1><p>' + "Useful practical learning content. ".repeat(45) + '</p><a href="/learn">Explore courses</a><img src="/hero.jpg" alt="Learners using laptops"></body></html>';
  const result = inspectPageHtml(html, "/learn");
  const codes = result.findings.map(item => item.code);
  assert.equal(codes.includes("missing_page_title"), false);
  assert.equal(codes.includes("missing_mobile_viewport"), false);
  assert.equal(codes.includes("missing_main_heading"), false);
  assert.equal(codes.includes("images_without_alt"), false);
});

test("observer returns actionable evidence and never claims a heuristic is a proven defect", () => {
  const result = inspectPageHtml("<html><body><h1>Coming soon</h1><p>Placeholder content</p></body></html>", "/draft");
  const finding = result.findings.find(item => item.code === "possible_placeholder_content");
  assert.ok(finding);
  assert.ok(finding.recommendation);
  assert.ok(finding.humanImpact);
  assert.ok(finding.evidence);
});

test("observer extracts navigation destinations for visitor-journey analysis", () => {
  const result = inspectPageHtml('<html><body><a href="/learn">Explore learning</a><a href="https://example.com">External</a></body></html>', "/");
  assert.deepEqual(result.linkHrefs, ["/learn", "https://example.com"]);
});
