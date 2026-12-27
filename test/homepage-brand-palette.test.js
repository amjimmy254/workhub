"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("public homepage uses the approved WORKHUB navy and orange palette", () => {
  const css = fs.readFileSync(path.join(__dirname, "../public/homepage-refresh.css"), "utf8");
  const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
  assert.match(css, /--home-ink:#102B50/);
  assert.match(css, /--home-green:#F47735/);
  assert.match(css, /background:#F3F6FA!important/);
  assert.match(css, /\.wh-home-final-cta\{background:#102B50!important\}/);
  assert.match(html, /homepage-refresh\.css/);
});
