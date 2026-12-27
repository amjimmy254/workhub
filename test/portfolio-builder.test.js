"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, "..", "public", file), "utf8");
const builder = read("portfolio-builder.html");

test("portfolio builder provides an accessible responsive profile editor and preview", () => {
  assert.match(builder, /id="portfolioForm"/);
  assert.match(builder, /aria-labelledby="form-title"/);
  assert.match(builder, /id="preview-heading"/);
  assert.match(builder, /@media\(max-width:850px\)/);
  assert.match(builder, /@media print/);
});

test("portfolio builder supports real skills, project evidence and optional contact", () => {
  for (const field of ["name", "headline", "about", "skills", "projectTitle", "projectType", "projectDescription", "contribution", "projectUrl", "contact"]) {
    assert.match(builder, new RegExp('name="' + field + '"'));
  }
  assert.match(builder, /Print \/ Save PDF/);
  assert.match(builder, /Copy portfolio text/);
});

test("portfolio builder uses readable contrast for the logo and empty preview hints", () => {\n  assert.match(builder, /\.brand span\\{color:#A34712!important\\}/);\n  assert.match(builder, /\.empty-hint\\{color:#596B7D!important/);\n  assert.match(builder, /\.project-meta\\{font-size:11px!important;color:#5B6D80!important/);\n});\n\ntest("portfolio builder is browser-only and gives clear privacy and honesty guidance", () => {
  assert.match(builder, /not sent to WORKHUB or saved to an account/);
  assert.match(builder, /Label practice projects clearly/);
  assert.match(builder, /never invent clients, qualifications, testimonials or results/i);
  assert.doesNotMatch(builder, /localStorage|sessionStorage|fetch\s*\(/);
});

test("portfolio resources link to the interactive builder", () => {
  assert.match(read("digital-portfolio-guide-kenya.html"), /href="\/portfolio-builder.html"/);
  assert.match(read("digital-portfolio-starter-template-kenya.html"), /href="\/portfolio-builder.html"/);
  assert.match(read("resources.html"), /href="\/portfolio-builder.html"/);
});
