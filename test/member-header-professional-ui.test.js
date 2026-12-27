const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const workspace = fs.readFileSync(path.join(__dirname, "..", "public", "workspace-ui.js"), "utf8");
const styles = fs.readFileSync(path.join(__dirname, "..", "public", "professional-refresh.css"), "utf8");

test("member header exposes accessible account, verification, notification and profile controls", () => {
  assert.match(workspace, /aria-label="Member account header"/);
  assert.match(workspace, /id="whGreeting"/);
  assert.match(workspace, /id="whVerificationStatus"[^>]*aria-live="polite"/);
  assert.match(workspace, /id="whHeaderUsername"/);
  assert.match(workspace, /id="whHeaderNotificationCount"[^>]*aria-live="polite"/);
  assert.match(workspace, /aria-label="Open your profile"/);
  assert.match(workspace, /aria-controls="whNavigation"/);
});

test("member header uses the member's first name and keeps username separate", () => {
  assert.match(workspace, /const firstName=fullName\?fullName\.split\(\/\\s\+\/\)\[0\]:""/);
  assert.match(workspace, /"Welcome, "\+firstName/);
  assert.match(workspace, /username\?\s*"@"\+p\.username/);
});

test("notification badge is capped and announces the unread count accessibly", () => {
  assert.match(workspace, /unread>99\?"99\+"/);
  assert.match(workspace, /Notifications, "\+unread\+" unread/);
});

test("header styling supports keyboard focus, reduced motion and narrow screens", () => {
  assert.match(styles, /\.wh-header-action:focus-visible/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(styles, /@media\(max-width:380px\)/);
  assert.match(styles, /\.wh-header-profile-label/);
});

test("mobile member navigation removes the decorative square and keeps the drawer sharp above its backdrop", () => {
  assert.match(styles, /#whShell>\.wh-head:before\{content:none!important;display:none!important/);
  assert.match(styles, /#whShell>\.wh-nav\{position:fixed!important;z-index:10020!important/);
  assert.match(styles, /backdrop-filter:none!important/);
});

test("Academy lessons open reading material before completion", () => {
  assert.match(workspace, /data-open-lesson/);
  assert.match(workspace, /wh-academy-reader-copy/);
  assert.match(workspace, /Finish reading &amp; complete lesson/);
  assert.match(workspace, /readConfirmed:true/);
});

test("opening mobile navigation keeps the active workspace page tappable", () => {
  assert.match(workspace, /wh-menu-open>\.wh-content\{display:block!important;visibility:visible!important;pointer-events:auto!important/);
  assert.match(workspace, /wh-menu-open>\.wh-content>\.wh-page\.active\{display:block!important;visibility:visible!important;pointer-events:auto!important/);
});


test("member workspace uses the unified WORKHUB navy and orange visual system", () => {
  assert.match(workspace, /unified navy, white and restrained orange system/);
  assert.match(workspace, /--wh-brand-navy:#102B50/);
  assert.match(workspace, /--wh-brand-orange:#F47735/);
  assert.match(workspace, /prefers-reduced-motion:reduce/);
  assert.match(workspace, /focus-visible/);
});
