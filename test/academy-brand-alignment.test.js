"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("public Academy and learning paths use the approved WORKHUB brand palette", () => {
  const academy = read("public/academy.html");
  const paths = read("public/learning-paths.html");

  for (const [name, html] of [["Academy", academy], ["Learning paths", paths]]) {
    assert.match(html, /#102B50/i, `${name} must use WORKHUB deep navy`);
    assert.match(html, /#F47735/i, `${name} must use WORKHUB orange`);
    assert.match(html, /#F3F6FA/i, `${name} must use the approved light neutral surface`);
    assert.match(html, /#DCE5EB/i, `${name} must use the shared border neutral`);
  }

  assert.doesNotMatch(academy, /#173b59|#ed8b45|#f4f7f9/i);
  assert.doesNotMatch(paths, /#244f73|#df8744|#f4f7fa/i);
});
