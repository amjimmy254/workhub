const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("developer guide documents the live advertiser postback contract safely", () => {
  const html = fs.readFileSync("public/developer.html", "utf8");
  assert.match(html, /api\/postbacks\/advertiser\/conversion/);
  assert.match(html, /eventId/);
  assert.match(html, /clickReference/);
  assert.match(html, /conversionEvent/);
  assert.match(html, /x-workhub-signature/);
  assert.match(html, /createHmac\("sha256"/);
  assert.match(html, /server only/i);
  assert.match(html, /does not create a member reward/i);
  assert.match(html, /separate sandbox tester/i);
  assert.match(html, /does not issue production credentials/i);
  assert.doesNotMatch(html, /WORKHUB_ADVERTISER_POSTBACK_SECRET\s*[:=]\s*["'][^"']{32,}["']/);
});

test("partner workspace and advertiser pages link to the developer guide", () => {
  for (const file of ["public/partner-dashboard.html", "public/advertise.html"]) {
    const html = fs.readFileSync(file, "utf8");
    assert.match(html, /href="\/developer\.html"/);
  }
});


test("developer guide wraps long inline code references on narrow screens", () => {
  const html = fs.readFileSync("public/developer.html", "utf8");
  assert.match(html, /p code\\s*\\{[^}]*overflow-wrap:\\s*anywhere/);
  assert.match(html, /p code\\s*\\{[^}]*word-break:\\s*break-word/);
});
