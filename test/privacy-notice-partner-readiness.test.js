import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/privacy.html", import.meta.url), "utf8");

test("privacy notice clearly states adult-only member eligibility", () => {
  assert.match(html, /intended for adults aged 18 and over/i);
  assert.match(html, /do not knowingly permit individuals under 18/i);
});

test("survey-provider disclosure has balanced paragraph markup", () => {
  const section = html.match(/<h2>4\. Task providers and other service partners<\/h2>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section, "partner privacy section exists");
  assert.equal((section.match(/<p(?:\s[^>]*)?>/g) || []).length, (section.match(/<\/p>/g) || []).length);
});

test("privacy notice has a current revision date and contact route", () => {
  assert.match(html, /Last updated: 25 December 2026/);
  assert.match(html, /mailto:support@workhub\.co\.ke/);
});
