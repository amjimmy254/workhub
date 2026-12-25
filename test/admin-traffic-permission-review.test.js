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

test("backend registers an admin-only provider permission queue and audited decisions",()=>{
 const routes=fs.readFileSync("advertiser-routes.js","utf8");
 assert.match(routes,/CREATE TABLE IF NOT EXISTS advertiser_campaign_traffic_permissions/);
 assert.match(routes,/app\.get\("\/api\/admin\/advertiser\/traffic-permissions",auth,admin/);
 assert.match(routes,/app\.patch\("\/api\/admin\/advertiser\/traffic-permissions\/:id",auth,admin/);
 assert.match(routes,/provider_contract.*provider_policy.*written_approval.*other/);
 assert.match(routes,/admin_audit_logs\(admin_member_id,action,target_type,target_id,details\)/);
 assert.match(routes,/advertiser_traffic_permission_/);
});

test("incentivized and mixed traffic are checked at campaign approval and launch",()=>{
 const routes=fs.readFileSync("advertiser-routes.js","utf8");
 const launch=fs.readFileSync("campaign-launch-routes.js","utf8");
 assert.match(routes,/status==="approved"&&current\.traffic_policy!=="non_incentivized"/);
 assert.match(routes,/FROM advertiser_campaign_traffic_permissions WHERE campaign_id=\$1 AND status='approved'/);
 assert.match(launch,/current\.traffic_policy!=="non_incentivized"/);
 assert.match(launch,/FROM advertiser_campaign_traffic_permissions WHERE campaign_id=\$1/);
 assert.match(launch,/provider-specific permission approval/);
});
