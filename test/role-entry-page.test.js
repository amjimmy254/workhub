const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");

test("public role entry page separates member, publisher and advertiser journeys",()=>{
 const page=fs.readFileSync("public/join.html","utf8");
 assert.match(page,/<h2>Member<\/h2>/);
 assert.match(page,/<h2>Publisher<\/h2>/);
 assert.match(page,/<h2>Advertiser<\/h2>/);
 assert.match(page,/href="\/">Create a member account/);
 assert.match(page,/href="\/publishers\.html">Apply as a publisher/);
 assert.match(page,/href="\/advertise\.html">Start an advertiser brief/);
 assert.match(page,/does not automatically create an approved account/);
 assert.match(page,/campaign access, activate traffic or authorize payment/);
});

test("public site navigation and role application pages link back to role selector",()=>{
 const home=fs.readFileSync("public/index.html","utf8");
 const publisher=fs.readFileSync("public/publishers.html","utf8");
 const advertiser=fs.readFileSync("public/advertise.html","utf8");
 const sitemap=fs.readFileSync("public/sitemap.xml","utf8");
 assert.match(home,/href="\/join\.html">Choose your role/);
 assert.match(publisher,/href="\/partner-dashboard\.html">Link it to your verified WORKHUB account/);
 assert.match(advertiser,/href="\/partner-dashboard\.html">Link it to your verified WORKHUB account/);
 assert.match(sitemap,/https:\/\/workhub\.co\.ke\/join\.html/);
});


test("publisher application review and campaign operations remain server-side admin-only",()=>{
 const publisher=fs.readFileSync("publisher-routes.js","utf8");
 const advertiser=fs.readFileSync("advertiser-routes.js","utf8");
 assert.match(publisher,/app\.get\("\/api\/admin\/publisher\/applications",auth,admin,/);
 assert.match(publisher,/app\.patch\("\/api\/admin\/publisher\/applications\/:id",auth,admin,/);
 assert.match(publisher,/Approval does not yet enable campaign serving/);
 assert.match(advertiser,/app\.get\("\/api\/admin\/advertiser\/payments",auth,admin,/);
 assert.match(advertiser,/app\.post\("\/api\/admin\/advertiser\/campaigns",auth,admin,/);
 assert.match(advertiser,/app\.get\("\/api\/admin\/advertiser\/campaign-requests",deps\.auth,admin,/);
 assert.match(advertiser,/app\.patch\("\/api\/admin\/advertiser\/campaign-requests\/:id",deps\.auth,admin,/);
 assert.match(advertiser,/No payment has been taken and no campaign is live/);
});

test("publisher application inline script parses before the submit handler can run",()=>{
 const publisher=fs.readFileSync("public/publishers.html","utf8");
 const start=publisher.lastIndexOf("<script>");
 const end=publisher.indexOf("</script>",start);
 assert.ok(start>=0&&end>start,"publisher form script exists");
 assert.doesNotThrow(()=>new vm.Script(publisher.slice(start+8,end)));
});
test("public publisher and advertiser forms only submit review requests, not role credentials",()=>{
 const publisher=fs.readFileSync("publisher-routes.js","utf8");
 const advertiser=fs.readFileSync("advertiser-routes.js","utf8");
 assert.match(publisher,/app\.post\("\/api\/publisher\/applications",submitLimit,partnerAuth,async/);
 assert.match(publisher,/publisher application has been received for manual review/);
 assert.match(publisher,/sendPartnerVerificationLink\(req\.user\.id,email,"publisher"\)/);
 assert.match(publisher,/send-access-link/);
 assert.match(advertiser,/app\.post\("\/api\/advertiser\/campaign-requests",submitLimit,partnerAuth,async/);
 assert.match(advertiser,/No payment has been taken and no campaign is live/);
 assert.doesNotMatch(publisher,/INSERT INTO members/);
 assert.doesNotMatch(advertiser,/INSERT INTO members/);
});

test("partner status workspace links applications only to verified signed-in member endpoints",()=>{
 const page=fs.readFileSync("public/partner-dashboard.html","utf8");
 const publisher=fs.readFileSync("publisher-routes.js","utf8");
 const advertiser=fs.readFileSync("advertiser-routes.js","utf8");
 assert.match(page,/localStorage\.getItem\("workhub_token"\)/);
 assert.match(page,/\/api\/my\/publisher-application\/link/);
 assert.match(page,/\/api\/my\/advertiser-request\/link/);
 assert.match(page,/does not grant Publisher or Advertiser privileges/i);
 assert.match(publisher,/ADD COLUMN IF NOT EXISTS member_id uuid REFERENCES members\(id\)/);
 assert.match(advertiser,/ADD COLUMN IF NOT EXISTS member_id uuid REFERENCES members\(id\)/);
 assert.match(publisher,/lower\(contact_email\)=lower\(\$2\)/);
 assert.match(advertiser,/lower\(contact_email\)=lower\(\$2\)/);
 assert.match(publisher,/app\.post\("\/api\/my\/publisher-application\/link",partnerAuth,/);
 assert.match(advertiser,/app\.post\("\/api\/my\/advertiser-request\/link",partnerAuth,/);
});

test("partner workspace provides a responsive application review journey without implying live activation",()=>{
 const page=fs.readFileSync("public/partner-dashboard.html","utf8");
 assert.match(page,/<title>Partner workspace \| WORKHUB<\/title>/);
 assert.match(page,/viewport/);
 assert.match(page,/How partner activation works/);
 assert.match(page,/Create and verify your account/);
 assert.match(page,/Complete review checks/);
 assert.match(page,/Separate activation approval/);
 assert.match(page,/Application approved · activation checks remain/);
 assert.match(page,/does not grant Publisher or Advertiser privileges/i);
 assert.match(page,/Live campaign tools, provider integrations, tracking, settlements and payments are not enabled by this status page/);
 assert.match(page,/@media\(max-width:760px\)/);
});

test("publisher workspace offers DNS TXT ownership verification and keeps review separate",()=>{
 const page=fs.readFileSync("public/partner-dashboard.html","utf8");
 const routes=fs.readFileSync("publisher-routes.js","utf8");
 assert.match(page,/Add a website you control/);
 assert.match(page,/Add this DNS TXT record/);
 assert.match(page,/Verify DNS record/);
 assert.match(page,/WORKHUB's quality approval are separate checks/);
 assert.match(page,/\/api\/my\/publisher-properties/);
 assert.match(routes,/\/api\/admin\/publisher\/properties/);
 assert.match(routes,/resolveTxt\("_workhub-verification\."/);
 assert.match(routes,/verification_status='verified'/);
 assert.match(routes,/Approval does not activate campaign traffic or integrations/);
});

test("publisher and advertiser pages offer international self-onboarding without changing member registration",()=>{
 const publisher=fs.readFileSync("public/publishers.html","utf8");
 const advertiser=fs.readFileSync("public/advertise.html","utf8");
 const server=fs.readFileSync("server.js","utf8");
 const home=fs.readFileSync("public/index.html","utf8");
 const onboarding=fs.readFileSync("partner-onboarding-routes.js","utf8");
 for(const page of [publisher,advertiser]){
  assert.match(page,/accountCountryCode/);
  assert.match(page,/accountCountry/);
  assert.match(page,/accountPassword/);
  assert.match(page,/\/api\/partner\/onboarding\/register/);
 }
 assert.match(onboarding,/INSERT INTO publisher_applications/);
 assert.match(onboarding,/INSERT INTO advertiser_campaign_requests/);
 assert.match(onboarding,/partner_only/);
 assert.match(server,/country!=="Kenya"/);
 assert.match(server,/member\.partner_only&&!allowPartner/);
 assert.match(home,/d\.user\?\.role==="partner"/);
});

test("WORKHUB Academy has practical learning paths, progress tracking and transparent completion records",()=>{
 const page=fs.readFileSync("public/academy.html","utf8");
 const resources=fs.readFileSync("public/resources.html","utf8");
 const home=fs.readFileSync("public/index.html","utf8");
 const sitemap=fs.readFileSync("public/sitemap.xml","utf8");
 for(const id of ["digital-marketing","freelancing","graphic-design","ai-tools","communication","online-business","cv-writing","social-media"])assert.match(page,new RegExp('data-course="'+id+'"'));
 assert.match(page,/data-lesson/);assert.match(page,/data-quiz/);assert.match(page,/data-assignment/);
 assert.match(page,/workhub-academy-progress-v1/);assert.match(page,/Certificate of Completion/);
 assert.match(page,/Not an accredited qualification/);
 assert.match(page,/\?workspace=academy/);assert.match(page,/saved to your WORKHUB member account/);
 const workspace=fs.readFileSync("public/workspace-ui.js","utf8");
 const courseLinks={"digital-marketing":"digital-marketing","freelancing":"freelancing","graphic-design":"graphic-design","ai-tools":"ai-tools","communication":"communication-skills","online-business":"online-business","cv-writing":"cv-writing","social-media":"social-media-management"};
 for(const [publicKey,memberKey] of Object.entries(courseLinks)){assert.match(page,new RegExp("workspace=academy&amp;course="+memberKey));}
 assert.match(workspace,/const publicAcademyCourseMap=/);assert.match(workspace,/selectedAcademyCourseKey=requested/);
 assert.match(resources,/href="\/academy\.html"/);assert.match(home,/href="\/academy\.html"/);assert.match(sitemap,/https:\/\/workhub\.co\.ke\/academy\.html/);
});
