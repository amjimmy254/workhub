const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("homepage presents a clear learning-first path to transparent digital opportunities",()=>{
 const page=fs.readFileSync("public/index.html","utf8");
 assert.ok(page.includes("<h1>Build skills.<br><span>Find your next opportunity.</span></h1>"));
 assert.ok(page.includes("A practical place to learn digital skills, make safer decisions online"));
 assert.ok(page.includes("Useful knowledge first. Better opportunities next."));
 assert.ok(page.includes("Build practical skills"));
 assert.ok(page.includes("Stay safer online"));
 assert.ok(page.includes("Discover real opportunities"));
 assert.ok(page.includes("A clear path from learning to participation"));
 assert.ok(page.includes("Different ways to put your skills to use"));
 assert.ok(page.includes("WORKHUB-created assignments explain the deliverable, deadline and review criteria"));
 assert.ok(page.includes("Never pay a deposit, activation fee or another charge to unlock an opportunity."));
 assert.ok(page.includes("Start with one useful thing today."));
 assert.ok(page.includes("Create a free account"));
 assert.ok(page.includes("WORKHUB does not promise employment, fixed income or a guaranteed supply of activities."));
 assert.doesNotMatch(page,/Know where WORKHUB rewards come from/);
 assert.doesNotMatch(page,/Your WORKHUB account brings partner offers, completion tracking and your KSh rewards wallet together/);
});

test("signup and sign-in introductions explain learning and opportunities before rewards",()=>{
 const page=fs.readFileSync("public/index.html","utf8");
 assert.match(page,/Explore practical learning resources, understand digital opportunities and review optional activities when available/);
 assert.match(page,/access practical learning, discover eligible digital opportunities, manage assignments and review your activity/);
 assert.match(page,/Review the provider, eligibility, requirements and terms before taking part/);
});

test("homepage redesign includes responsive layout and distinct partner pathways",()=>{
 const page=fs.readFileSync("public/index.html","utf8");
 const css=fs.readFileSync("public/homepage-refresh.css","utf8");
 assert.match(page,/href="\/publishers\.html">For publishers<\/a>/);
 assert.match(page,/href="\/advertise\.html">For advertisers<\/a>/);
 assert.match(page,/href="\/join\.html">Choose your role<\/a>/);
 assert.match(page,/homepage-refresh\.css/);
 assert.match(css,/@media\(max-width:760px\)/);
 assert.match(css,/prefers-reduced-motion/);
});
