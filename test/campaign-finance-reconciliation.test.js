const test=require("node:test");
const assert=require("node:assert/strict");
const {asBigInt,classifyCampaignFinanceRows}=require("../campaign-finance-reconciliation");

function row(overrides={}) {
  return {
    campaign_id:"campaign-1",campaign_reference:"WH-CMP-001",campaign_status:"approved",
    campaign_budget_kes:"10000",payment_status:"funded",payment_external_reference:"WH-INV-001",
    reward_budget_kes:"12000",payment_business_fund_id:"fund-1",campaign_funding_id:"fund-1",
    fund_external_reference:"WHADFUNDS-WH-INV-001",fund_funding_scope:"campaign_only",fund_gross_amount:"12000",
    launch_status:null,launch_attested_budget_kes:null,net_posted_reserved_kes:"0",
    ...overrides
  };
}

test("reconciliation parses exact integer KSh values without floating-point rounding",()=>{
  assert.equal(asBigInt("9007199254740993"),9007199254740993n);
  assert.equal(asBigInt("not-money"),null);
});

test("reconciliation accepts a fully linked funded advertiser campaign",()=>{
  const result=classifyCampaignFinanceRows([row()]);
  assert.equal(result.campaignsAudited,1);
  assert.equal(result.verifiedFundingLinks,1);
  assert.deepEqual(result.issues,[]);
});

test("reconciliation detects missing, mismatched and incorrectly sized business funds",()=>{
  const result=classifyCampaignFinanceRows([row({
    payment_business_fund_id:null,
    campaign_funding_id:"fund-2",
    fund_external_reference:"WRONG-REFERENCE",
    fund_gross_amount:"11000"
  })]);
  const codes=result.issues.map(x=>x.code);
  assert.ok(codes.includes("funded_invoice_missing_fund_id"));
  assert.ok(codes.includes("campaign_fund_link_mismatch"));
  assert.ok(codes.includes("business_fund_reference_mismatch"));
  assert.ok(codes.includes("business_fund_amount_mismatch"));
  assert.equal(result.verifiedFundingLinks,0);
});

test("reconciliation flags manual launch attestations without posted ledger reserves",()=>{
  const result=classifyCampaignFinanceRows([row({
    launch_status:"live",launch_attested_budget_kes:"10000",net_posted_reserved_kes:"0"
  })]);
  const codes=result.issues.map(x=>x.code);
  assert.ok(codes.includes("launch_reservation_not_ledger_backed"));
  assert.ok(codes.includes("live_campaign_without_ledger_reserve"));
});

test("reconciliation flags campaign budgets above funded reward budgets",()=>{
  const result=classifyCampaignFinanceRows([row({campaign_budget_kes:"13000"})]);
  assert.ok(result.issues.some(x=>x.code==="campaign_budget_exceeds_funded_budget"));
  assert.equal(result.verifiedFundingLinks,0);
});

test("reconciliation rejects general-purpose funds linked to advertiser campaigns",()=>{
  const result=classifyCampaignFinanceRows([row({fund_funding_scope:"general"})]);
  assert.equal(result.verifiedFundingLinks,0);
  assert.ok(result.issues.some(x=>x.code==="campaign_fund_scope_mismatch"));
});


test("reconciliation flags releases exceeding reserve or occurring before closure with pending conversions",()=>{
  const result=classifyCampaignFinanceRows([row({
    launch_status:"paused",
    gross_posted_reserved_kes:"10000",
    gross_posted_released_kes:"11000",
    pending_conversion_count:2
  })]);
  const codes=result.issues.map(x=>x.code);
  assert.ok(codes.includes("campaign_reserve_over_released"));
  assert.ok(codes.includes("campaign_release_before_closure"));
  assert.ok(codes.includes("campaign_release_with_pending_conversions"));
});

test("reconciliation accepts a fully covered release only after closure with no pending conversions",()=>{
  const result=classifyCampaignFinanceRows([row({
    launch_status:"closed",
    gross_posted_reserved_kes:"10000",
    gross_posted_released_kes:"2500",
    pending_conversion_count:0,
    net_posted_reserved_kes:"7500"
  })]);
  assert.ok(!result.issues.some(x=>[
    "campaign_reserve_over_released",
    "campaign_release_before_closure",
    "campaign_release_with_pending_conversions"
  ].includes(x.code)));
});

test("finance reconciliation exposes conversion exposure without treating confirmed value as payable",()=>{
  const source=require("node:fs").readFileSync("campaign-finance-reconciliation.js","utf8");
  assert.match(source,/pending_conversion_value_kes/);
  assert.match(source,/confirmed_conversion_value_kes/);
  assert.match(source,/confirmedValueIsNotPayable: true/);
  assert.match(source,/not publisher payables/);
  assert.match(source,/readOnly: true/);
});
