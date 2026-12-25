import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../public/", import.meta.url);
const page = readFileSync(new URL("partner-information.html", root), "utf8");
const home = readFileSync(new URL("index.html", root), "utf8");
const sitemap = readFileSync(new URL("sitemap.xml", root), "utf8");

test("partner information page explains the real WORKHUB platform model", () => {
  for (const phrase of [
    "digital learning and opportunity-discovery platform",
    "members must sign in",
    "adults aged 18 and over",
    "Partner experiences are optional",
    "Traffic quality and prohibited activity",
    "Reward verification and financial controls",
    "cash-withdrawal model",
    "support@workhub.co.ke",
    "privacy.html",
    "terms.html"
  ]) assert.ok(page.toLowerCase().includes(phrase.toLowerCase()), `missing partner disclosure: ${phrase}`);
});

test("partner information page does not claim provider approval or invented traffic", () => {
  assert.match(page, /not a claim that any particular provider has approved WORKHUB/i);
  assert.match(page, /do not publish invented user counts/i);
  assert.match(page, /written terms or written confirmation/i);
});

test("partner information page is linked from the public homepage and sitemap", () => {
  assert.match(home, /href="\/partner-information\.html"/);
  assert.match(sitemap, /https:\/\/workhub\.co\.ke\/partner-information\.html/);
});
