"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

function htmlFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return htmlFiles(fullPath);
    return entry.isFile() && entry.name.endsWith(".html") ? [fullPath] : [];
  });
}

test("every public WORKHUB page loads the shared professional design system", () => {
  const pages = htmlFiles(path.join(__dirname, "..", "public"));
  assert.ok(pages.length >= 20, "expected the public page inventory to be present");
  for (const file of pages) {
    const source = fs.readFileSync(file, "utf8");
    const isStandaloneWemaPreview = file.endsWith(path.join("public", "wema-live.html")) &&
      source.includes(":root{color-scheme:dark;") &&
      source.includes("--navy:#071a32") &&
      source.includes("--orange:#f47735");
    assert.ok(source.includes('/professional-refresh.css') || isStandaloneWemaPreview,
      `${file} must load the shared design system or declare its intentional standalone brand tokens`);
    assert.doesNotMatch(source, /http:\/\/workhub\.co\.ke/i, `${file} must not use insecure internal links`);
  }
});

test("professional design system defines the approved light corporate palette", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "public", "professional-refresh.css"), "utf8");
  for (const token of ["#F3F6F8", "#3F7193", "#4B8984", "#263746"]) {
    assert.ok(css.includes(token), `missing approved design token ${token}`);
  }
  assert.match(css, /prefers-reduced-motion/);
});

test("homepage refresh uses the approved WORKHUB navy and orange brand palette", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "public", "homepage-refresh.css"), "utf8");
  for (const token of ["#102B50", "#fff", "#F3F6FA", "#F47735"]) {
    assert.ok(css.includes(token), `homepage refresh is missing brand token ${token}`);
  }
  assert.match(css, /prefers-reduced-motion/);
  assert.ok(css.includes(".wh-home-final-cta"), "homepage final CTA styling must be present");
});


test("public footer contact links and publisher CTA meet strong text contrast", () => {
  const shared = fs.readFileSync(path.join(__dirname, "..", "public", "professional-refresh.css"), "utf8");
  const partner = fs.readFileSync(path.join(__dirname, "..", "public", "partner-experience.css"), "utf8");
  assert.ok(shared.includes('footer a[href$="contact.html"]{display:inline-block;color:#102B50!important;background:#FFFFFF!important;'), "footer contact links must use a high-contrast navy-on-white treatment");
  assert.ok(partner.includes(".partner-hero-actions .primary{background:#F47735;color:#102B50!important;"), "publisher CTA must use a high-contrast navy label on orange");
});
