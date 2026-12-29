const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..","public");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
test("partner centre has a responsive role-specific workspace navigation",()=>{
 const page=read("partner-dashboard.html");
 assert.match(page,/id="workspaceNav" class="partner-workspace-nav hidden"/);
 for(const id of ["cards","publisherCard","advertiserCard","propertyPanel","partnerProcess","partnerSupport"])assert.match(page,new RegExp('href="#'+id+'"'));
 assert.match(page,/\$\("workspaceNav"\)\.classList\.remove\("hidden"\)/);
});
test("publisher and advertiser public pages share the same professional navigation",()=>{
 for(const name of ["publishers.html","advertise.html"]){
  const page=read(name);
  assert.match(page,/<header class="partner-header">/);
  assert.match(page,/class="partner-brand"/);
  assert.match(page,/class="partner-links"/);
  assert.match(page,/href="\/partner-dashboard\.html"/);
  assert.match(page,/href="\/partner-experience\.css"/);
 }
});
test("partner experience theme defines consistent spacing, focus states and mobile navigation",()=>{
 const css=read("partner-experience.css");
 assert.match(css,/\.partner-workspace-nav/);
 assert.match(css,/gap:18px/);
 assert.match(css,/focus-visible/);
 assert.match(css,/@media\(max-width:720px\)/);
 assert.match(css,/overflow-x:auto/);
 assert.doesNotMatch(css,/position:\s*sticky/);
});

test("partner verification page lets applicants request a fresh access link",()=>{
 const page=read("partner-verify.html");
 assert.match(page,/id="resendForm"/);
 assert.match(page,/id="resendEmail"/);
 assert.match(page,/id="resendType"/);
 assert.match(page,/\/api\/partner\/onboarding\/resend-link/);
 assert.match(page,/If a matching partner application exists/);
});
