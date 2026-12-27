const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const workspace = fs.readFileSync(path.join(__dirname, "..", "public", "workspace-ui.js"), "utf8");

test("every member navigation destination is registered and can be selected", () => {
  const allowlistMatch = workspace.match(/const workspacePages=new Set\(\[([^\]]+)\]\)/);
  assert.ok(allowlistMatch, "workspace route allowlist should exist");
  const allowed = new Set([...allowlistMatch[1].matchAll(/"([^"]+)"/g)].map(match => match[1]));
  const navStart = workspace.indexOf('<nav class="wh-nav');
  const navEnd = workspace.indexOf("</nav>", navStart);
  assert.ok(navStart >= 0 && navEnd > navStart, "member navigation markup should exist");
  const nav = workspace.slice(navStart, navEnd);
  const destinations = [...new Set([...nav.matchAll(/data-wh="([^"]+)"/g)].map(match => match[1]))];
  assert.ok(destinations.length > 0, "member navigation should expose destinations");
  for (const destination of destinations) {
    assert.ok(allowed.has(destination), `navigation destination "${destination}" must be in workspacePages`);
    assert.ok(workspace.includes(`id="wh-${destination}"`), `navigation destination "${destination}" must have a matching page section`);
  }
});

test("member navigation delegates clicks, validates destinations and keeps Daily Login distinct", () => {
  assert.match(workspace, /navigation\\?\\.addEventListener\\("click"/);
  assert.match(workspace, /target\\.closest\\("\\[data-wh\\]"/);
  assert.match(workspace, /activeNavigationTarget=target/);
  assert.match(workspace, /data-wh-daily-login="true"/);
  assert.match(workspace, /focusDailyLoginOnLoad=true/);
  assert.match(workspace, /if\\(!workspacePages\\.has\\(destination\\)\\)return;show\\(destination\\);closeMenu\\(\\)/);
});
test("mobile member drawer uses a compact two-column layout without vertical scrolling", () => {
  assert.match(workspace, /wh-mobile-drawer-scroll-authority/);
  assert.match(workspace, /body\\.wh-authenticated main\\.wrap>#memberArea>#whShell\\.wh-menu-open>nav#whNavigation\\.wh-nav/);
  assert.match(workspace, /grid-template-columns:repeat\\(2,minmax\\(0,1fr\\)\\)!important/);
  assert.match(workspace, /overflow:hidden!important/);
  assert.match(workspace, /max-height:calc\\(100dvh - 68px/);
  assert.match(workspace, /wh-menu-open:after\\{pointer-events:none!important/);
});

test("professional refresh does not override drawer transform or intercept navigation touches", () => {
  const styles = fs.readFileSync(path.join(__dirname, "..", "public", "professional-refresh.css"), "utf8");
  const mobileNav = styles.slice(styles.indexOf("/* Mobile member navigation:"), styles.indexOf("/* Academy reading panel */"));
  assert.ok(mobileNav.length > 0, "mobile navigation style block should exist");
  assert.doesNotMatch(mobileNav, /transform\s*:/, "workspace-ui.js must own the drawer open/close transform");
  assert.match(mobileNav, /wh-menu-open:after\{z-index:10000!important;pointer-events:none!important/);
});