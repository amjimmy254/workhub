const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("homepage leads with practical learning and transparent digital opportunities",()=>{
 const page=fs.readFileSync("public/index.html","utf8");
 assert.ok(page.includes("<h1>Learn practical digital skills.<br><span>Explore. Participate. Grow.</span></h1>"));
 assert.match(page,/<h2>Build skills and make informed online choices\.<\/h2>/);
 assert.match(page,/Practical learning resources/);
 assert.match(page,/Online-safety guidance/);
 assert.match(page,/Clear opportunity details/);
 assert.match(page,/Optional partner activities/);
 assert.match(page,/<h2>Optional partner experiences and practical assignments<\/h2>/);
 assert.ok(page.includes("<h2>How WORKHUB supports learning and informed participation</h2>"));
 assert.equal(page.includes("What WORKHUB does — from offer to payout"),false);
 assert.ok(page.includes("PRACTICAL GUIDES"));
 assert.ok(page.includes("ONLINE SAFETY"));
 assert.doesNotMatch(page,/Know where WORKHUB rewards come from/);
 assert.doesNotMatch(page,/Your WORKHUB account brings partner offers, completion tracking and your KSh rewards wallet together/);
});

test("signup and sign-in introductions explain learning and opportunities before rewards",()=>{
 const page=fs.readFileSync("public/index.html","utf8");
 assert.match(page,/Explore practical learning resources, understand digital opportunities and review optional activities when available/);
 assert.match(page,/access practical learning, discover eligible digital opportunities, manage assignments and review your activity/);
 assert.match(page,/Review the provider, eligibility, requirements and terms before taking part/);
});
