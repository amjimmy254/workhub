const test=require("node:test");
const assert=require("node:assert/strict");
const {publisherPlacementIssueCodes}=require("./publisher-routes");

const healthy={
 landing_url:"https://example.com/offer",
 approved_property_hosts:["example.com"],
 placement_status:"approved",
 publisher_status:"approved",
 access_status:"active",
 tracking_configured:true,
 campaign_status:"approved",
 placement_scope:"publishers",
 traffic_policy:"standard",
 start_date:"2026-01-01",
 end_date:"2027-01-01",
 payment_status:"funded",
 launch_status:"live"
};

test("publisher placement health accepts a fully eligible configured placement",()=>{
 assert.deepEqual(publisherPlacementIssueCodes(healthy,"2026-12-25"),[]);
});

test("publisher placement health flags missing approval, destination and tracking checks",()=>{
 const issues=publisherPlacementIssueCodes({...healthy,placement_status:"paused",landing_url:"http://localhost",tracking_configured:false},"2026-12-25");
 assert.deepEqual(issues,["placement_approved","destination_https","property_match","tracking_configured"]);
});

test("publisher placement health requires explicit incentivized traffic approval",()=>{
 const issues=publisherPlacementIssueCodes({...healthy,traffic_policy:"incentivized",traffic_permission_status:"pending"},"2026-12-25");
 assert.deepEqual(issues,["traffic_permission"]);
});

test("publisher placement health flags campaign date, funding and launch changes",()=>{
 const issues=publisherPlacementIssueCodes({...healthy,end_date:"2026-01-01",payment_status:"pending",launch_status:"paused"},"2026-12-25");
 assert.deepEqual(issues,["campaign_dates","payment_funded","launch_live"]);
});
