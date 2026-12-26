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

test("member navigation delegates clicks and validates destinations before switching pages", () => {
  assert.match(workspace, /navigation\?\.addEventListener\("click"/);
  assert.match(workspace, /target\.closest\("\[data-wh\]"\)/);
  assert.match(workspace, /if\(!workspacePages\.has\(destination\)\)return;show\(destination\);closeMenu\(\)/);
});
test("open mobile navigation remains a vertically scrollable touch region", () => {
  assert.match(workspace, /wh-final-mobile-drawer-scroll/);
  assert.match(workspace, /overflow-y:scroll!important/);
  assert.match(workspace, /-webkit-overflow-scrolling:touch!important/);
  assert.match(workspace, /touch-action:pan-y!important/);
  assert.match(workspace, /wh-menu-open:after\{pointer-events:none!important/);
});
