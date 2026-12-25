const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("homepage leads with practical learning and transparent digital opportunities",()=>{
 const page=fs.readFileSync("public/index.html","utf8");
 assert.ok(page.includes("<h1>Build practical digital skills.<br><span>Make informed online choices.</span></h1>"));
 assert.ok(page.includes("<h2>Learn, stay safe and make informed decisions online.</h2>"));
 assert.ok(page.includes("Explore practical learning guides, develop useful digital skills and learn how to stay safe online."));
 assert.ok(page.includes("Practical guides for everyday digital confidence"));
 assert.ok(page.includes("Stay safe online"));
 assert.ok(page.includes("Build digital skills"));
 assert.ok(page.includes("Evaluate online opportunities"));
 assert.ok(page.includes("A simple path from learning to informed opportunity discovery"));
 assert.ok(page.includes("Different types of digital opportunities"));
 assert.ok(page.includes("Optional third-party experiences and WORKHUB-created assignments are separate."));
 assert.ok(page.includes("Start with free learning resources"));
 assert.ok(page.includes("Create your free account"));
 assert.ok(page.includes("WORKHUB does not promise employment, a fixed income or a guaranteed supply of activities."));
 assert.doesNotMatch(page,/Know where WORKHUB rewards come from/);
 assert.doesNotMatch(page,/Your WORKHUB account brings partner offers, completion tracking and your KSh rewards wallet together/);
});

test("signup and sign-in introductions explain learning and opportunities before rewards",()=>{
 const page=fs.readFileSync("public/index.html","utf8");
 assert.match(page,/Explore practical learning resources, understand digital opportunities and review optional activities when available/);
 assert.match(page,/access practical learning, discover eligible digital opportunities, manage assignments and review your activity/);
 assert.match(page,/Review the provider, eligibility, requirements and terms before taking part/);
});

// Keep homepage assertions aligned with the live learning-first public positioning.
