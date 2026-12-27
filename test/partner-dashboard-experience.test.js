const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "../public/partner-dashboard.html"), "utf8");

test("partner dashboard uses a compact role-aware navigation", () => {
  assert.match(html, /data-nav-role="overview"/);
  assert.match(html, /data-nav-role="analytics"/);
  assert.match(html, /data-nav-role="publisher"/);
  assert.match(html, /data-nav-role="publisher-integration"/);
  assert.match(html, /data-nav-role="publisher-placements"/);
  assert.match(html, /data-nav-role="advertiser"/);
  assert.doesNotMatch(html.match(/<nav id="workspaceNav"[\s\S]*?<\/nav>/)?.[0] || "", /Activation steps/);
});

test("publisher-only and advertiser-only accounts receive distinct dashboard titles", () => {
  assert.match(html, /title\.textContent="Publisher workspace"/);
  assert.match(html, /title\.textContent="Advertiser workspace"/);
  assert.match(html, /publisherApplicationFound===true/);
  assert.match(html, /advertiserRequestFound===true/);
});

test("activation explainer is retained for signed-out visitors but hidden after sign-in", () => {
  assert.match(html, /id="partnerProcess"[^>]*signed-out-only/);
  assert.match(html, /\$\("partnerProcess"\)\.classList\.add\("hidden"\)/);
});

test("signed-out access badge does not claim the account is already verified", () => {
  assert.match(html, /id="partnerAccessBadge" class="secure-note" aria-label="Secure partner access">● Secure partner access/);
});

test("partner dashboard inline JavaScript parses", () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  assert.ok(scripts.length > 0, "expected an inline dashboard script");
  for (const script of scripts) new vm.Script(script);
});
