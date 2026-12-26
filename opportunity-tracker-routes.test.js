const test=require("node:test"); const assert=require("node:assert/strict");
const {validateTrackerInput,ALLOWED_STATUSES}=require("./opportunity-tracker-routes");
test("opportunity tracker accepts valid source and application records",()=>{
 const v=validateTrackerInput({title:"Junior Data Analyst",organisation:"Example Employer",sourceUrl:"https://example.org/jobs/1",applicationUrl:"https://example.org/apply",status:"preparing",deadline:"2027-01-30"});
 assert.equal(v.status,"preparing"); assert.equal(v.deadline,"2027-01-30");
});
test("opportunity tracker rejects unsafe links and invalid statuses",()=>{
 assert.throws(()=>validateTrackerInput({title:"Role",organisation:"Employer",sourceUrl:"javascript:alert(1)"}),/valid HTTP or HTTPS/);
 assert.throws(()=>validateTrackerInput({title:"Role",organisation:"Employer",sourceUrl:"https://example.org",status:"hired"}),/valid application status/);
});
test("tracker statuses remain explicit and bounded",()=>{
 assert.deepEqual([...ALLOWED_STATUSES],["saved","preparing","applied","interview","offer","rejected","withdrawn","closed"]);
 assert.throws(()=>validateTrackerInput({title:"A",organisation:"B",sourceUrl:"https://example.org"}),/title and organisation/);
});
