"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const workspace = fs.readFileSync(path.join(__dirname, "..", "public", "workspace-ui.js"), "utf8");
const legacyHome = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");

test("partner offers and surveys have a separate member destination", () => {
  assert.match(workspace, /id="wh-providers"/);
  assert.match(workspace, /data-wh="providers"/);
  assert.match(workspace, /OPTIONAL PARTNER EXPERIENCES/);
  assert.match(workspace, /id="whTheoremReachCard"/);
  assert.match(workspace, /id="whRapidReachCard"/);
  assert.match(workspace, /id="whCpagripCard"/);
});

test("WORKHUB assignment board does not contain a paid-surveys task category or launcher", () => {
  assert.doesNotMatch(workspace, /selectedCategory==="Surveys"/);
  assert.doesNotMatch(workspace, /whTaskFindSurveys/);
  assert.doesNotMatch(legacyHome, /theoremReachJob/);
  assert.doesNotMatch(legacyHome, /SURVEY TASK/);
});


test("public HTML keeps the member dashboard inert until an authenticated session is verified", () => {
  assert.match(legacyHome, /<template id="memberAreaTemplate"><section id="memberArea"/);
  assert.match(legacyHome, /template\.content\.cloneNode\(true\)/);
  const publicMarkup = legacyHome.split("<template id=\"memberAreaTemplate\">")[0] + legacyHome.split("</template>")[1];
  assert.doesNotMatch(publicMarkup, /id="memberArea"/);
});

test("public FAQ uses the WORKHUB domain contact and current task and payout guidance", () => {
  assert.match(legacyHome, /support@workhub\.co\.ke/);
  assert.doesNotMatch(legacyHome, /@gmail\.com/i);
  assert.doesNotMatch(legacyHome, /Why can my offer list be empty\?/i);
  assert.doesNotMatch(legacyHome, /illustrative examples only/i);
  assert.doesNotMatch(legacyHome, /when payout operations are available/i);
  assert.doesNotMatch(legacyHome, /No funded and approved tasks are available right now/i);
});


test("public page inline JavaScript remains syntactically valid", () => {
  const scriptStart = legacyHome.indexOf("<script>") + "<script>".length;
  const scriptEnd = legacyHome.indexOf("</script>", scriptStart);
  assert.ok(scriptEnd > scriptStart, "main inline script should exist");
  assert.doesNotThrow(() => new vm.Script(legacyHome.slice(scriptStart, scriptEnd)));
});

test("member overview puts practical learning and resources before digital opportunity participation", () => {
  assert.match(workspace, /wh-home-learning/);
  assert.match(workspace, /START WITH LEARNING/);
  assert.match(workspace, /Build practical digital skills/);
  assert.match(workspace, /href="\/resources\.html"/);
  assert.match(workspace, /href="\/spot-fake-online-jobs-kenya\.html"/);
  assert.match(workspace, /LEARN &amp; RESOURCES/);
  assert.match(workspace, /DIGITAL OPPORTUNITIES/);
  assert.match(workspace, /Explore your next opportunity/);
  assert.match(workspace, /no opportunity guarantees income/);
  assert.match(workspace, /id="whHomeAvailable"/);
  assert.match(workspace, /id="whHomePending"/);
  assert.match(workspace, /data-wh="tasks"/);
  assert.match(workspace, /data-wh="academy"/);
  assert.match(workspace, /OPTIONAL PARTNER EXPERIENCES/);
  assert.doesNotThrow(() => new vm.Script(workspace));
});
