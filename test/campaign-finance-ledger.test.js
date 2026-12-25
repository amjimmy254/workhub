const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {validateBalancedJournal,validateJournalApproval,validateCampaignFundingAllocation,prepareCampaignAllocationPreview,validateCampaignAllocationTransition,JOURNAL_TYPES,ACCOUNT_TYPES}=require("../campaign-finance-ledger");

test("campaign finance journal validation accepts balanced whole-KSh double entries",()=>{
  const result=validateBalancedJournal(1250,[
    {debitKes:1250,creditKes:0},
    {debitKes:0,creditKes:1250}
  ]);
  assert.deepEqual(result,{amountKes:1250,debitTotalKes:1250,creditTotalKes:1250,balanced:true});
});

test("campaign finance journal validation rejects unbalanced or malformed entries",()=>{
  assert.throws(()=>validateBalancedJournal(100,[
    {debitKes:100,creditKes:0},{debitKes:0,creditKes:90}
  ]),/not balanced/);
  assert.throws(()=>validateBalancedJournal(100,[
    {debitKes:100,creditKes:100},{debitKes:0,creditKes:100}
  ]),/either a positive debit or a positive credit/);
  assert.throws(()=>validateBalancedJournal(0,[]),/positive whole-KSh/);
  assert.throws(()=>validateBalancedJournal(100,[
    {debitKes:Number.MAX_SAFE_INTEGER,creditKes:0},{debitKes:Number.MAX_SAFE_INTEGER,creditKes:0}
  ]),/safe KSh integer range/);
});

test("ledger foundation defines KES-only immutable journal evidence and database balance guards",()=>{
  const source=fs.readFileSync("campaign-finance-ledger.js","utf8");
  assert.ok(JOURNAL_TYPES.has("campaign_reserve"));
  assert.ok(JOURNAL_TYPES.has("publisher_payable_accrual"));
  assert.ok(ACCOUNT_TYPES.has("liability"));
  assert.match(source,/idempotency_key text NOT NULL UNIQUE/);
  assert.match(source,/currency char\(3\) NOT NULL DEFAULT 'KES' CHECK\(currency='KES'\)/);
  assert.match(source,/DEFERRABLE INITIALLY DEFERRED/);
  assert.match(source,/debit_total <> journal_row\.amount_kes OR credit_total <> journal_row\.amount_kes/);
  assert.match(source,/Posted campaign finance journals are immutable/);
  assert.match(source,/reversal_of uuid UNIQUE/);
});

test("finance ledger is schema-only and cannot post, reserve, settle or touch member wallets",()=>{
  const source=fs.readFileSync("campaign-finance-ledger.js","utf8");
  assert.doesNotMatch(source,/app\.(post|patch|put|delete)\(/);
  assert.doesNotMatch(source,/UPDATE business_funds|UPDATE wallets|INSERT INTO wallet_transactions|app\.(post|patch|put|delete)\(/);
  assert.match(source,/deliberately exposes no posting/i);
});

test("campaign funding allocation proposal requires confirmed matching funding and stays within both budgets",()=>{
  const proposal=validateCampaignFundingAllocation({
    paymentStatus:"funded",campaignId:"campaign-1",paymentId:"invoice-1",
    paymentBusinessFundId:"fund-1",campaignFundingId:"fund-1",
    allocationAmountKes:8000,invoiceRewardBudgetKes:10000,campaignBudgetKes:9000
  });
  assert.equal(proposal.status,"proposed");
  assert.equal(proposal.amountKes,8000);
  assert.equal(proposal.currency,"KES");
  assert.equal(proposal.financialBalancesChanged,false);
  assert.throws(()=>validateCampaignFundingAllocation({
    paymentStatus:"awaiting_payment",campaignId:"c",paymentId:"p",
    paymentBusinessFundId:"f",campaignFundingId:"f",
    allocationAmountKes:10,invoiceRewardBudgetKes:10,campaignBudgetKes:10
  }),/provider-confirmed funded invoice/);
  assert.throws(()=>validateCampaignFundingAllocation({
    paymentStatus:"funded",campaignId:"c",paymentId:"p",
    paymentBusinessFundId:"f1",campaignFundingId:"f2",
    allocationAmountKes:10,invoiceRewardBudgetKes:10,campaignBudgetKes:10
  }),/matching funding identifiers/);
  assert.throws(()=>validateCampaignFundingAllocation({
    paymentStatus:"funded",campaignId:"c",paymentId:"p",
    paymentBusinessFundId:"f",campaignFundingId:"f",
    allocationAmountKes:11,invoiceRewardBudgetKes:10,campaignBudgetKes:10
  }),/cannot exceed/);
});

test("campaign-specific allocation schema is idempotent and separate from shared fund balances",()=>{
  const source=fs.readFileSync("campaign-finance-ledger.js","utf8");
  assert.match(source,/CREATE TABLE IF NOT EXISTS campaign_funding_allocations/);
  assert.match(source,/campaign_id uuid NOT NULL UNIQUE/);
  assert.match(source,/payment_id uuid NOT NULL UNIQUE/);
  assert.match(source,/idempotency_key text NOT NULL UNIQUE/);
  assert.match(source,/CREATE TABLE IF NOT EXISTS campaign_funding_allocation_events/);
  assert.doesNotMatch(source,/UPDATE business_funds|UPDATE wallets|INSERT INTO wallet_transactions/);
});

test("campaign allocation lifecycle requires distinct approval and only permits forward transitions",()=>{
  assert.deepEqual(validateCampaignAllocationTransition("proposed","allocated","admin-b","admin-a"),{
    currentStatus:"proposed",nextStatus:"allocated",allowed:true
  });
  assert.throws(()=>validateCampaignAllocationTransition("proposed","allocated","admin-a","admin-a"),/different administrator/);
  assert.throws(()=>validateCampaignAllocationTransition("allocated","proposed","admin-b","admin-a"),/Invalid campaign funding allocation state transition/);
  assert.throws(()=>validateCampaignAllocationTransition("released","allocated","admin-b","admin-a"),/Invalid campaign funding allocation state transition/);
  assert.throws(()=>validateCampaignAllocationTransition("proposed","cancelled",null,"admin-a"),/authenticated administrator/);
});

test("database schema protects allocation identity, lifecycle, and append-only event history",()=>{
  const source=fs.readFileSync("campaign-finance-ledger.js","utf8");
  assert.match(source,/workhub_guard_campaign_funding_allocation/);
  assert.ok(source.includes("AS $function$"));
  assert.match(source,/NEW\.approved_by IS DISTINCT FROM OLD\.approved_by/);
  assert.match(source,/NEW\.approved_at IS DISTINCT FROM OLD\.approved_at/);
  assert.match(source,/created_by uuid NOT NULL REFERENCES members/);
  assert.match(source,/Allocation approval and release metadata can change only during a valid state transition/);
  assert.match(source,/Cancelled proposal cannot carry approval or release metadata/);
  assert.match(source,/Allocation approval requires a separate approver and timestamp/);
  assert.match(source,/Invalid campaign funding allocation state transition/);
  assert.match(source,/workhub_prevent_campaign_allocation_event_mutation/);
  assert.match(source,/Campaign allocation events are append-only/);
});

test("campaign allocation preview calculates remaining budgets without writing financial records",()=>{
  const preview=prepareCampaignAllocationPreview({
    paymentStatus:"funded",campaignId:"campaign-1",paymentId:"invoice-1",
    paymentBusinessFundId:"fund-1",campaignFundingId:"fund-1",
    allocationAmountKes:3000,invoiceRewardBudgetKes:10000,campaignBudgetKes:9000,
    existingInvoiceAllocationsKes:2000,existingCampaignAllocationsKes:1000
  });
  assert.equal(preview.previewOnly,true);
  assert.equal(preview.invoiceRemainingAfterPreviewKes,5000);
  assert.equal(preview.campaignRemainingAfterPreviewKes,5000);
  assert.equal(preview.ledgerEntriesCreated,false);
  assert.equal(preview.businessFundBalanceChanged,false);
  assert.equal(preview.financialBalancesChanged,false);
  assert.equal(preview.memberWalletsChanged,false);
  assert.equal(preview.payoutCreated,false);
  assert.throws(()=>prepareCampaignAllocationPreview({
    paymentStatus:"funded",campaignId:"c",paymentId:"p",
    paymentBusinessFundId:"f",campaignFundingId:"f",
    allocationAmountKes:3000,invoiceRewardBudgetKes:10000,campaignBudgetKes:9000,
    existingInvoiceAllocationsKes:8000,existingCampaignAllocationsKes:0
  }),/remaining invoice or campaign budget/);
  assert.throws(()=>prepareCampaignAllocationPreview({
    paymentStatus:"funded",campaignId:"c",paymentId:"p",
    paymentBusinessFundId:"f",campaignFundingId:"f",
    allocationAmountKes:10,invoiceRewardBudgetKes:10,campaignBudgetKes:10,
    existingInvoiceAllocationsKes:-1,existingCampaignAllocationsKes:0
  }),/non-negative whole-KSh/);
});


test("journal approval requires an independent administrator and verifiable evidence",()=>{
  const approval=validateJournalApproval({
    createdBy:"admin-maker",approvedBy:"admin-checker",
    approvalReference:"FIN-REVIEW-2026-001",status:"draft"
  });
  assert.equal(approval.approved,true);
  assert.equal(approval.financialBalancesChanged,false);
  assert.throws(()=>validateJournalApproval({
    createdBy:"admin-maker",approvedBy:"admin-maker",
    approvalReference:"FIN-REVIEW-2026-001"
  }),/cannot approve their own/);
  assert.throws(()=>validateJournalApproval({
    createdBy:"admin-maker",approvedBy:"admin-checker",
    approvalReference:"short"
  }),/evidence reference/);
  assert.throws(()=>validateJournalApproval({
    createdBy:"admin-maker",approvedBy:"admin-checker",
    approvalReference:"FIN-REVIEW-2026-001",status:"posted"
  }),/while the journal remains a draft/);
});

test("database journal maker-checker guard requires separate approval before posting and freezes approved evidence",()=>{
  const source=fs.readFileSync("campaign-finance-ledger.js","utf8");
  assert.match(source,/approved_by uuid REFERENCES members/);
  assert.match(source,/campaign_finance_journal_approval_complete/);
  assert.match(source,/workhub_guard_campaign_finance_journal_approval/);
  assert.match(source,/NEW\.approved_by=NEW\.created_by/);
  assert.match(source,/Posting requires creator, approver and poster to be three different administrators/);
  assert.match(source,/Approved journal details are immutable/);
  assert.match(source,/journal_approver IS NOT NULL/);
});

test("journal posting requires creator, approver and poster to be three separate administrators",()=>{
  const {validateJournalPosting}=require("../campaign-finance-ledger");
  const input={createdBy:"maker",approvedBy:"checker",postedBy:"poster"};
  assert.equal(validateJournalPosting(input).postingAuthorized,true);
  for (const invalid of [
    {...input,approvedBy:"maker"},
    {...input,postedBy:"maker"},
    {...input,postedBy:"checker"}
  ]) assert.throws(()=>validateJournalPosting(invalid),/three different administrators/);
  const source=fs.readFileSync("campaign-finance-ledger.js","utf8");
  assert.match(source,/NEW\.posted_by=NEW\.approved_by/);
});

test("reserve release requires distinct creator, release approver and releaser plus evidence",()=>{
  const {validateCampaignAllocationRelease}=require("../campaign-finance-ledger");
  const input={createdBy:"maker",releaseApprovedBy:"checker",releasedBy:"releaser",releaseApprovalReference:"REL-APPROVAL-2026-01"};
  assert.equal(validateCampaignAllocationRelease(input).releaseAuthorized,true);
  for (const invalid of [
    {...input,releasedBy:"maker"},
    {...input,releaseApprovedBy:"maker"},
    {...input,releasedBy:"checker"},
    {...input,releaseApprovalReference:"short"}
  ]) assert.throws(()=>validateCampaignAllocationRelease(invalid));
  const source=fs.readFileSync("campaign-finance-ledger.js","utf8");
  assert.match(source,/campaign_funding_allocation_release_evidence_complete/);
  assert.match(source,/NEW\.release_approved_by IS DISTINCT FROM OLD\.release_approved_by/);
  assert.match(source,/Allocation release requires independent three-party approval/);
  assert.match(source,/release_approval_reference text/);
});

test("reserve release remains schema-only with no release route or financial mutations",()=>{
  const source=fs.readFileSync("campaign-finance-ledger.js","utf8");
  assert.match(source,/deliberately exposes no posting, reservation, release/i);
  assert.doesNotMatch(source,/app\.(post|patch|put|delete)\(/);
  assert.doesNotMatch(source,/UPDATE business_funds|UPDATE wallets|INSERT INTO wallet_transactions/);
});
