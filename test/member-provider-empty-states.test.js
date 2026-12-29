const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const workspace = fs.readFileSync(path.join(__dirname, "..", "public", "workspace-ui.js"), "utf8");

test("partner empty inventory points members to useful learning and official opportunities", () => {
  assert.match(workspace, /id="whProviderLearningFallback"/);
  assert.match(workspace, /Partner opportunities vary by provider, location and eligibility/);
  assert.match(workspace, /href="\/academy\.html"/);
  assert.match(workspace, /href="\/resources\.html"/);
  assert.match(workspace, /href="\/opportunities\.html"/);
  assert.match(workspace, /does not guarantee that a new offer will appear/);
});

test("provider inventory errors use member-safe copy rather than raw exception details", () => {
  assert.match(workspace, /Offers could not be loaded right now/);
  assert.match(workspace, /Partner opportunities could not be loaded/);
  assert.match(workspace, /whMonlixRetry/);
  assert.match(workspace, /whPubScaleRetry/);
  assert.doesNotMatch(workspace, /Unable to load PubScale tasks<\/h4><p>'\+esc\(e\.message\)/);
});

test("empty Monlix inventory does not imply provider approval is missing", () => {
  assert.match(workspace, /No eligible Monlix offers are available right now/);
  assert.match(workspace, /Offers depend on provider inventory and your eligibility/);
  assert.doesNotMatch(workspace, /No Monlix offers are available right now\. Provider approval and live Kenya inventory are required/);
});
