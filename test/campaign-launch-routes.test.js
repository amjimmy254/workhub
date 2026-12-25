const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("campaign launch controls require funded approved campaigns and separate launch approval",()=>{
  const source=fs.readFileSync("campaign-launch-routes.js","utf8");
  assert.match(source,/payment_status!==\"funded\"/);
  assert.match(source,/campaign\.status!==\"approved\"/);
  assert.match(source,/reservation_confirmed_by===req\.user\.id/);
  assert.match(source,/at least one eligible publisher placement/);
  assert.match(source,/campaign_reserve/);
  assert.match(source,/campaign_release/);
  assert.match(source,/posted campaign-ledger reserve journals cover the full campaign budget/);
  assert.match(source,/FROM campaign_finance_journals/);
  assert.match(source,/financialBalancesChanged:false/);
  assert.doesNotMatch(source,/UPDATE business_funds|UPDATE wallets|INSERT INTO wallet_transactions|payment_transactions/);
});

test("campaign launch-control schema records manual evidence and gates live status",()=>{
  const source=fs.readFileSync("campaign-launch-routes.js","utf8");
  assert.match(source,/reservation_reference text/);
  assert.match(source,/reservation_evidence text/);
  assert.match(source,/reservation_confirmed_by uuid/);
  assert.match(source,/launch_approved_by uuid/);
  assert.match(source,/CHECK\(status <> 'live' OR/);
});

test("tracking and conversion routes require a live campaign launch control",()=>{
  const source=fs.readFileSync("attribution-routes.js","utf8");
  assert.ok((source.match(/JOIN campaign_launch_controls lc ON lc\.campaign_id=c\.id AND lc\.status='live'/g)||[]).length >= 2);
  assert.match(source,/reserved_budget_kes>=c\.budget_kes/);
  assert.match(source,/This campaign link is unavailable/);
});

test("server initializes and registers campaign launch controls",()=>{
  const source=fs.readFileSync("server.js","utf8");
  assert.match(source,/ensureCampaignLaunchSchema\(pool\)/);
  assert.match(source,/registerCampaignLaunchRoutes\(app/);
});

test("campaign closure requires a paused control and preserves finance reserves",()=>{
  const source=fs.readFileSync("campaign-launch-routes.js","utf8");
  assert.match(source,/action==="close"&&current\.status!=="paused"/);
  assert.match(source,/FROM campaign_conversions WHERE campaign_id=\$1 AND status='pending'/);
  assert.match(source,/reserved funds remain ring-fenced/);
  assert.match(source,/Reserve release remains a separate finance-controlled process/);
  const closeBranch=source.slice(source.indexOf('if(action==="close")'),source.indexOf('const status=action==="pause"'));
  assert.doesNotMatch(closeBranch,/INSERT INTO campaign_finance_journals|UPDATE campaign_finance_journals|INSERT INTO business_funds|UPDATE business_funds|INSERT INTO campaign_finance_journal_lines|UPDATE wallets/);
});
