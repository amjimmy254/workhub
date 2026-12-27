"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

test("public opportunity centre uses the approved WORKHUB brand palette",()=>{
 const html=fs.readFileSync(path.join(__dirname,"../public/opportunities.html"),"utf8");
 assert.match(html,/--navy:#102B50/);
 assert.match(html,/--orange:#F47735/);
 assert.match(html,/--bg:#F3F6FA/);
 assert.match(html,/technology-backgrounds\.css/);
 assert.match(html,/professional-refresh\.css/);
});
