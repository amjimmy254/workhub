const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("developer sandbox UI is authenticated and labels the synthetic environment", () => {
  const html = fs.readFileSync("public/developer-sandbox.html", "utf8");
  assert.match(html, /localStorage\.getItem\("workhub_token"\)/);
  assert.match(html, /Authorization:"Bearer "\+token/);
  assert.match(html, /WH-SBX-/);
  assert.match(html, /sandbox/);
  assert.match(html, /temporary test secret/i);
  assert.match(html, /not saved by this page/i);
  assert.match(html, /test events do not affect campaigns, reporting, funding, member balances or settlements/i);
  assert.doesNotMatch(html, /localStorage\.setItem\([^\n]*testSecret/i);
});

test("sandbox browser script parses without syntax errors", () => {
  const html = fs.readFileSync("public/developer-sandbox.html", "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(script, "sandbox script exists");
  assert.doesNotThrow(() => new vm.Script(script[1]));
});

test("developer guide links to the sandbox tester and distinguishes production", () => {
  const html = fs.readFileSync("public/developer.html", "utf8");
  assert.match(html, /href="\/developer-sandbox\.html"/);
  assert.match(html, /separate sandbox tester/i);
  assert.match(html, /does not issue production credentials/i);
});
