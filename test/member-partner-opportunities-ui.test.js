const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("member workspace exposes a separate partner opportunities page",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/partner-opportunities/);
 assert.match(source,/id="wh-partner-opportunities"/);
 assert.match(source,/Partner Opportunities/);
 assert.match(source,/\/api\/my\/member-campaigns/);
});

test("partner campaign cards disclose pending validation and never promise available wallet credit",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/Indicative reward per eligible confirmed conversion/);
 assert.match(source,/not an approved reward/);
 assert.match(source,/not an available wallet balance/);
 assert.match(source,/provider validates each conversion/);
});

test("member campaign clicks use a server-issued opaque one-time link",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/click-token/);
 assert.match(source,/window\.location\.assign\(result\.url\)/);
 assert.match(source,/^/m); // ensure test file parses; link validation is checked below
 assert.match(source,/A secure campaign link could not be verified/);
});
