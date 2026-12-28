const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../public/workspace-ui.js"), "utf8");

test("mobile member navigation uses a compact two-column tool layout", () => {
  assert.match(source, /@media\(max-width:760px\)[\s\S]*?\.wh-nav-group\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(source, /\.wh-nav-heading\{[\s\S]*?grid-column:1\/-1/);
  assert.match(source, /\.wh-nav-icon\{[\s\S]*?flex:0 0 23px/);
});

test("mobile navigation keeps tool labels readable and tap targets usable", () => {
  assert.match(source, /min-height:38px!important/);
  assert.match(source, /font-size:11px!important/);
  assert.match(source, /overflow-wrap:anywhere!important/);
});
