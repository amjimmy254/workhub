const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("admin publisher network operations exposes placement request review queue",()=>{
 const source=fs.readFileSync("public/owner/admin-workspace.js","utf8");
 assert.match(source,/Publisher placement requests/);
 assert.match(source,/\/api\/admin\/publisher\/placement-requests/);
 assert.match(source,/awPlacementRequestRefresh/);
 assert.match(source,/data-review-publisher-placement/);
 assert.match(source,/loadPublisherPlacementRequests\(\)/);
});

test("admin placement decisions are explicit and remain separate from tracking activation",()=>{
 const source=fs.readFileSync("public/owner/admin-workspace.js","utf8");
 assert.match(source,/\["reviewing","approved","rejected","suspended"\]/);
 assert.match(source,/Save review decision/);
 assert.match(source,/does not create or activate a tracking placement/);
 assert.match(source,/does not create a tracking link or start traffic/);
 assert.match(source,/encodeURIComponent\(id\)/);
});

test("publisher-supplied placement fields and review notes are escaped before rendering",()=>{
 const source=fs.readFileSync("public/owner/admin-workspace.js","utf8");
 assert.match(source,/esc\(x\.placement_name\)/);
 assert.match(source,/esc\(x\.publisher_name\)/);
 assert.match(source,/esc\(x\.proposed_landing_url\)/);
 assert.match(source,/esc\(x\.placement_description\)/);
 assert.match(source,/esc\(x\.admin_notes\|\|""\)/);
});
