"use strict";

const fs = require("node:fs");
const test = require("node:test");
const assert = require("node:assert/strict");

const routes = fs.readFileSync("autopilot-routes.js", "utf8");
const server = fs.readFileSync("server.js", "utf8");
const dashboard = fs.readFileSync("public/owner/autopilot/index.html", "utf8");

test("Autopilot APIs require authenticated admin and exact founder email", () => {
  assert.match(routes, /const owner = \[auth, admin, founderOnly\]/);
  assert.match(routes, /signedInEmail !== ownerEmail/);
  assert.match(routes, /Founder-only access/);
});

test("Autopilot page is protected by the founder-only server route", () => {
  assert.match(server, /app\.get\("\/owner\/autopilot",auth,admin/);
  assert.match(server, /req\.user\?\.email/);
  assert.match(server, /public","owner","autopilot","index\.html/);
  assert.match(dashboard, /name="robots" content="noindex,nofollow,noarchive"/);
});

test("public scanner only checks same-origin HTTPS sitemap entries", () => {
  assert.match(routes, /new URL\("\/sitemap\.xml", origin\)/);
  assert.match(routes, /url\.origin !== origin\.origin/);
  assert.match(routes, /url\.protocol !== "https:"/);
  assert.match(routes, /slice\(0, 100\)/);
  assert.match(routes, /interval '4 minutes'/);
});

test("Autopilot persists scan history without exposing account data", () => {
  assert.match(routes, /CREATE TABLE IF NOT EXISTS workhub_autopilot_scans/);
  assert.match(routes, /founder_member_id uuid NOT NULL/);
  assert.doesNotMatch(routes, /SELECT .* FROM members/i);
  assert.match(server, /await ensureAutopilotSchema\(pool\)/);
});
