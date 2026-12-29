const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = file => fs.readFileSync(path.join(__dirname, "..", "public", file), "utf8");

test("dedicated publisher portal has its own navigation and application journey", () => {
  const html = read("publisher-dashboard.html");
  for (const label of ["Overview", "Application", "My properties", "Integrations", "Placements", "Performance", "Help & support"]) {
    assert.match(html, new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(html, /href="\/publishers\.html#publisherForm"/);
  assert.match(html, /id="publisherNav"/);
  assert.match(html, /id="applicationStatus"/);
  assert.match(html, /id="propertyForm"/);
});

test("publisher portal uses existing authenticated publisher application and property APIs", () => {
  const html = read("publisher-dashboard.html");
  for (const endpoint of [
    "/api/my/publisher-application",
    "/api/my/publisher-application/link",
    "/api/my/publisher-application/send-access-link",
    "/api/my/publisher-properties",
    "/api/my/publisher-workspace",
    "/api/my/publisher-integration-requests"
  ]) assert.ok(html.includes(endpoint), "missing publisher endpoint " + endpoint);
  assert.match(html, /Authorization:"Bearer "\+token/);
});

test("publisher portal inline JavaScript parses", () => {
  const html = read("publisher-dashboard.html");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  assert.equal(scripts.length, 1);
  for (const script of scripts) new vm.Script(script);
});

test("publisher verification opens publisher portal without changing advertiser destination", () => {
  const html = read("partner-verify.html");
  assert.match(html, /publisherData\.application\?"\/publisher-dashboard\.html":advertiserData\.request\?"\/advertiser-dashboard\.html":"\/partner-dashboard\.html"/);
});


test("publisher application explains saved-account email failures and prevents duplicate resubmission", () => {
 const html=read("publisher-dashboard.html");
 const landing=read("publishers.html");
 assert.match(landing,/Request a fresh access link at \/partner-verify\.html/);
 assert.match(landing,/Do not create another account or resubmit the application/);
});


test("public publisher landing page follows WORKHUB brand tokens", () => {
 const html=read("publishers.html");
 assert.match(html,/--navy:#102B50/);
 assert.match(html,/--orange:#F47735/);
 assert.match(html,/--wash:#F3F6FA/);
 assert.match(html,/--brand:var\(--navy\)/);
});
