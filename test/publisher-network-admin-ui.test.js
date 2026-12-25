const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("admin workspace exposes publisher network operations without financial mutation controls",()=>{
 const source=fs.readFileSync("public/owner/admin-workspace.js","utf8");
 assert.match(source,/Publisher network operations/);
 assert.match(source,/\/api\/admin\/advertiser\/placements/);
 assert.match(source,/\/api\/admin\/advertiser\/launch-controls/);
 assert.match(source,/\/api\/admin\/advertiser\/publisher-performance/);
 assert.match(source,/\/api\/admin\/advertiser\/conversions/);
 assert.match(source,/\/api\/admin\/advertiser\/finance-reconciliation/);
 assert.match(source,/Campaign funding reconciliation/);
 assert.match(source,/Read-only audit complete/);
 assert.match(source,/Save validation/);
 assert.match(source,/querySelectorAll\("\[data-review-conversion\]"\)/);
 assert.match(source,/Record reservation evidence/);
 assert.match(source,/Traffic remains disabled until posted campaign-ledger reserve journals cover the full budget/);
 assert.match(source,/Approve launch \(second admin\)/);
 assert.match(source,/does not move money/);
 assert.doesNotMatch(source,/wallet_transactions|UPDATE wallets/);
});

test("publisher network UI keeps launch approval and finance attestation as separate actions",()=>{
 const source=fs.readFileSync("public/owner/admin-workspace.js","utf8");
 assert.match(source,/action:"confirm_reservation"/);
 assert.match(source,/action:"launch"/);
 assert.match(source,/different administrator must have confirmed reservation evidence/);
 assert.match(source,/reporting only; confirmed conversion value is not a payable or wallet credit/i);
});

test("admin publisher review includes explicit workspace access activation controls",()=>{
 const source=fs.readFileSync("public/owner/admin-workspace.js","utf8");
 assert.match(source,/Publisher workspace access/);
 assert.match(source,/\/api\/admin\/publisher\/workspace-access/);
 assert.match(source,/approved_property_count/);
 assert.match(source,/Enable Publisher workspace/);
 assert.match(source,/Suspend access/);
 assert.match(source,/Each campaign and integration still requires separate approval/);
});
