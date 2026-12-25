const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("admin network operations exposes incentivized traffic permission review",()=>{
 const source=fs.readFileSync("public/owner/admin-workspace.js","utf8");
 assert.match(source,/Incentivized member traffic permission review/);
 assert.match(source,/\/api\/admin\/advertiser\/traffic-permissions/);
 assert.match(source,/awTrafficPermissionRefresh/);
 assert.match(source,/data-review-traffic-permission/);
 assert.match(source,/loadTrafficPermissionQueue\(\)/);
});

test("traffic permission approval requires evidence and an explicit human confirmation",()=>{
 const source=fs.readFileSync("public/owner/admin-workspace.js","utf8");
 assert.match(source,/Evidence reference \(required for approval\)/);
 assert.match(source,/evidenceReference\.length<6/);
 assert.match(source,/independently checked evidence/);
 assert.match(source,/does not launch the campaign or enable payouts/);
 assert.match(source,/encodeURIComponent\(id\)/);
});

test("advertiser claims and review data are escaped before rendering",()=>{
 const source=fs.readFileSync("public/owner/admin-workspace.js","utf8");
 assert.match(source,/esc\(x\.advertiser_claim\|\|"None supplied"\)/);
 assert.match(source,/esc\(x\.evidence_reference\|\|"—"\)/);
 assert.match(source,/esc\(x\.reviewed_by\|\|"—"\)/);
});
