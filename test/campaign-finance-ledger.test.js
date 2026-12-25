const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {validateBalancedJournal,JOURNAL_TYPES,ACCOUNT_TYPES}=require("../campaign-finance-ledger");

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
    {debitKes:Number.MAX_SAFE_INTEGER,creditKes:0},{debitKes:0,creditKes:Number.MAX_SAFE_INTEGER}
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
  assert.match(source,/no posting, reservation, release, refund, payable-accrual, wallet, or payout API/i);
});
