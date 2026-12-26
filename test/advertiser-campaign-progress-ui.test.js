const fs = require("node:fs");
const test = require("node:test");
const assert = require("node:assert/strict");

const dashboard = fs.readFileSync("public/partner-dashboard.html", "utf8");

test("advertiser campaign progress distinguishes review from launch checks", () => {
  assert.match(dashboard, /const stageNames=\["Brief received","WORKHUB review","Launch checks"\]/);
  assert.match(dashboard, /approved:"Approved · not yet live"/);
  assert.match(dashboard, /Separate launch, placement, reserve and tracking checks must still pass/);
});

test("rejected campaign progress clearly signals action is needed", () => {
  assert.match(dashboard, /rejected:"Changes or clarification required · see review note"/);
  assert.match(dashboard, /c\.status==="rejected"\?" is-action"/);
  assert.match(dashboard, /rejected:"Read the reviewer note carefully/);
});

test("campaign progress exposes accessible list semantics and responsive layout", () => {
  assert.match(dashboard, /track\.setAttribute\("role","list"\)/);
  assert.match(dashboard, /stage\.setAttribute\("role","listitem"\)/);
  assert.match(dashboard, /aria-label","Campaign progress"/);
  assert.match(dashboard, /@media\(max-width:420px\)\{\.campaign-status-track/);
});

test("campaign preview validates the form and funded reward budget", () => {
  assert.match(dashboard, /if\(!form\.reportValidity\(\)\)return/);
  assert.match(dashboard, /requestedBudget>fundedBudget/);
  assert.match(dashboard, /updateCampaignBudgetGuidance\(\)/);
});

test("campaign preview renders advertiser-entered values as text, not HTML", () => {
  assert.match(dashboard, /detail\.textContent=value/);
  assert.match(dashboard, /previewCampaignBrief/);
  assert.match(dashboard, /advertiserCampaignPreview/);
});
