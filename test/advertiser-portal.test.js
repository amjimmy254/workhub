const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = file => fs.readFileSync(path.join(__dirname, "..", "public", file), "utf8");

test("dedicated advertiser portal has advertiser-only navigation and workspace sections", () => {
  const html = read("advertiser-dashboard.html");
  for (const label of ["Overview", "My request", "Campaigns & funding", "Performance", "Developer integration", "Help & support"]) {
    assert.ok(html.includes(label), "missing advertiser portal item " + label);
  }
  assert.match(html, /id="advertiserWorkspace"/);
  assert.match(html, /id="advertiserCampaignForm"/);
  assert.match(html, /id="advertiserAnalyticsPanel"/);
  assert.match(html, /id="advertiserDeveloperPanel"/);
  assert.match(html, /href="\/advertise\.html#campaignForm">Start advertiser application/);
  assert.match(html, /body\.advertiser-portal #publisherCard/);
});

test("advertiser portal retains account-scoped request, funding, campaign and reporting APIs", () => {
  const html = read("advertiser-dashboard.html");
  for (const endpoint of [
    "/api/my/advertiser-workspace",
    "/api/my/advertiser-request/link",
    "/api/my/advertiser-analytics",
    "/api/my/developer/report",
    "/api/my/developer/credentials"
  ]) assert.ok(html.includes(endpoint), "missing advertiser endpoint " + endpoint);
});

test("advertiser portal inline JavaScript parses", () => {
  const html = read("advertiser-dashboard.html");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  assert.ok(scripts.length > 0);
  for (const script of scripts) new vm.Script(script);
});

test("partner email verification routes advertiser requests to the dedicated advertiser portal", () => {
  const html = read("partner-verify.html");
  assert.match(html, /api\/my\/advertiser-workspace/);
  assert.match(html, /advertiserData\.request\?"\/advertiser-dashboard\.html"/);
});


test("advertiser portal follows the WORKHUB navy, white, neutral and restrained orange brand", () => {
  const html = read("advertiser-dashboard.html");
  assert.match(html, /--ink:#102B50/);
  assert.match(html, /--blue:#102B50/);
  assert.match(html, /--teal:#F47735/);
  assert.match(html, /--wash:#F3F6FA/);
  assert.match(html, /partner-workspace-nav a\[aria-current=page\]\{background:#102B50/);
});


test("advertiser application explains saved-account email failures and prevents duplicate resubmission", () => {
  const html = read("advertise.html");
  assert.match(html, /if\(result\.accountCreated\|\|result\.applicationSaved\)/);
  assert.match(html, /Request a fresh access link at \/partner-verify\.html/);
  assert.match(html, /Do not create another account or resubmit the application/);
});
