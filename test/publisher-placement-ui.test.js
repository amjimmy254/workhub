const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const source=fs.readFileSync("public/partner-dashboard.html","utf8");

test("publisher workspace exposes a placement request form",()=>{
 for(const id of ["publisherPlacementPanel","publisherPlacementForm","placementCampaign","placementProperty","placementName","placementLanding","placementDescription","publisherPlacementRequestList"])assert.match(source,new RegExp('id="'+id+'"'));
 assert.match(source,/Request a campaign placement/);
 assert.match(source,/verified publisher property/i);
});

test("publisher placement UI uses authenticated member APIs and safely renders request values",()=>{
 assert.match(source,/\/api\/my\/publisher-placement-campaigns/);
 assert.match(source,/\/api\/my\/publisher-placement-requests/);
 assert.match(source,/Authorization:"Bearer "\+token/);
 assert.match(source,/title\.textContent=/);
 assert.match(source,/state\.textContent=/);
 assert.match(source,/r\.proposed_landing_url/);
});

test("placement approval is clearly distinguished from live tracking activation",()=>{
 assert.match(source,/An approved request is not a live tracking link/);
 assert.match(source,/separately creates and approves any tracking placement/);
});
