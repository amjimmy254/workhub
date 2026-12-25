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

test("incentivized campaign launch reads the canonical reviewed traffic-permission record",()=>{
  const source=fs.readFileSync("campaign-launch-routes.js","utf8");
  assert.match(source,/FROM campaign_traffic_permissions WHERE campaign_id=\$1 AND status='approved'/);
  assert.match(source,/evidence_type IN \('provider_contract','provider_policy','written_approval','other'\)/);
  assert.match(source,/reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL/);
  assert.doesNotMatch(source,/advertiser_campaign_traffic_permissions|provider_name/);
});
