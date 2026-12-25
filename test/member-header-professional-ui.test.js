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
