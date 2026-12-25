const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("public homepage exposes separate publisher and advertiser entry points", () => {
  const home = fs.readFileSync("public/index.html", "utf8");
  assert.match(home, /href="\/publishers\.html">For publishers<\/a>/);
  assert.match(home, /href="\/advertise\.html">For advertisers<\/a>/);
  assert.match(home, /href="\/join\.html">Choose your role<\/a>/);
  assert.ok(fs.existsSync("public/publishers.html"));
  assert.ok(fs.existsSync("public/advertise.html"));
});

test("publisher and advertiser links remain public role applications, not member dashboard navigation", () => {
  const publisher = fs.readFileSync("public/publishers.html", "utf8");
  const advertiser = fs.readFileSync("public/advertise.html", "utf8");
  assert.match(publisher, /Submit publisher application/);
  assert.match(advertiser, /Send campaign brief/);
  assert.match(publisher, /not automatic approval/i);
  assert.match(advertiser, /not a live advertisement, accepted order or payment/i);
});
