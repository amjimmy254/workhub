const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("Academy project worksheet is rendered as an accessible, explicit download action",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/if\(course\.project\)\s*\{/);
 assert.match(source,/panel\.className="wh-card"/);
 assert.match(source,/data-download-worksheet/);
 assert.match(source,/type="button" class="wh-action" data-download-worksheet/);
 assert.match(source,/Download project worksheet \(\.txt\)/);
});

test("Academy worksheet escapes project-supplied text before inserting it into the page",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/esc\(project\.title\)/);
 assert.match(source,/esc\(project\.brief\)/);
 assert.match(source,/project\.deliverables\.map\(item=>' <li>'/); // replaced below by exact structural assertion
 assert.match(source,/project\.deliverables\.map\(item=>'<li>'\+esc\(item\)\+'<\\/li>'\)/);
});

test("Academy worksheet download includes deliverables and a self-review without claiming credentials",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/WORKHUB ACADEMY — PORTFOLIO PROJECT/);
 assert.match(source,/MY WORK \/ NOTES/);
 assert.match(source,/SELF-REVIEW/);
 assert.match(source,/What evidence supports my work\?/);
 assert.match(source,/Do not include confidential client information or claim experience you do not have\./);
 assert.match(source,/type:"text\/plain;charset=utf-8"/);
 assert.match(source,/\.download="workhub-academy-"/);
});
