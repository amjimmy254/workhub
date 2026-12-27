const test=require("node:test"); const assert=require("node:assert/strict");
const {validateTrackerInput,ALLOWED_STATUSES}=require("./opportunity-tracker-routes");
test("opportunity tracker accepts valid source and application records",()=>{
 const v=validateTrackerInput({title:"Junior Data Analyst",organisation:"Example Employer",sourceUrl:"https://example.org/jobs/1",applicationUrl:"https://example.org/apply",status:"preparing",deadline:"2027-01-30"});
 assert.equal(v.status,"preparing"); assert.equal(v.deadline,"2027-01-30");
});
test("opportunity tracker accepts real leap-day deadlines",()=>{
 const v=validateTrackerInput({title:"Junior Developer",organisation:"Example Employer",sourceUrl:"https://example.org/jobs/2",deadline:"2028-02-29"});
 assert.equal(v.deadline,"2028-02-29");
});
test("opportunity tracker rejects impossible or malformed deadline dates",()=>{
 for (const deadline of ["2027-02-29","2027-04-31","2027-13-01","2027-01-30extra","2027-1-30"]) {
  assert.throws(()=>validateTrackerInput({title:"Role",organisation:"Employer",sourceUrl:"https://example.org",deadline}),/valid deadline date/);
 }
});
test("opportunity tracker rejects unsafe links and invalid statuses",()=>{
 assert.throws(()=>validateTrackerInput({title:"Role",organisation:"Employer",sourceUrl:"javascript:alert(1)"}),/valid HTTP or HTTPS/);
 assert.throws(()=>validateTrackerInput({title:"Role",organisation:"Employer",sourceUrl:"https://example.org",status:"hired"}),/valid application status/);
});
test("tracker statuses remain explicit and bounded",()=>{
 assert.deepEqual([...ALLOWED_STATUSES],["saved","preparing","applied","interview","offer","rejected","withdrawn","closed"]);
 assert.throws(()=>validateTrackerInput({title:"A",organisation:"B",sourceUrl:"https://example.org"}),/title and organisation/);
});
