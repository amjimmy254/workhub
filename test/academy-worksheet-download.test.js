const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

test("Academy project worksheet is rendered as an explicit download action",()=>{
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
 assert.match(source,/project\.deliverables\.map\(\(item,index\)=>/);
 assert.match(source,/esc\(item\)/);
});

test("Academy worksheet download includes deliverables and a self-review",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/WORKHUB ACADEMY — PORTFOLIO PROJECT/);
 assert.match(source,/MY WORK \/ NOTES/);
 assert.match(source,/SELF-REVIEW/);
 assert.match(source,/What evidence supports my work\?/);
 assert.match(source,/Do not include confidential client information or claim experience you do not have\./);
 assert.match(source,/type:"text\/plain;charset=utf-8"/);
 assert.match(source,/\.download="workhub-academy-"/);
});


test("Member Academy includes a CV and job application writing path with lessons, assessment and portfolio project",()=>{
 const source=fs.readFileSync("workspace-routes.js","utf8");
 assert.match(source,/"cv-writing":\{"key":"cv-writing","title":"CV & Job Application Writing"/);
 assert.match(source,/cv-purpose/);assert.match(source,/cv-structure/);assert.match(source,/job-application/);
 assert.match(source,/What is the most important rule when writing a CV\?/);
 assert.match(source,/"cv-writing":\{title:"Targeted CV and application pack"/);
});


test("Academy assessments provide answer-by-answer feedback and correct answers after submission",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/Assessment review/);
 assert.match(source,/Review your answers before retrying/);
 assert.match(source,/Your answer:/);
 assert.match(source,/Correct answer:/);
 assert.match(source,/Try assessment again/);
 assert.match(source,/wh-academy-assessment-review/);
});


test("Academy displays accessible visual progress for completed lessons",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/wh-academy-progress-summary/);
 assert.match(source,/role=\\?"progressbar/);
 assert.match(source,/aria-valuenow/);
 assert.match(source,/lessonPercent=course\.lessons\.length\?Math\.round\(done\.size\/course\.lessons\.length\*100\):0/);
});


test("Academy practical projects include an interactive deliverables checklist",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/data-project-check/);
 assert.match(source,/data-project-progress/);
 assert.match(source,/updateProjectProgress/);
 assert.match(source,/projectChecks\.forEach\(input=>input\.addEventListener\("change",\(\)=>\{/);
 assert.match(source,/wh-academy-project-checklist/);
});


test("Academy worksheet export preserves checked project deliverables",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/projectChecks\[index\]\?\.checked\?"x":" "/);
});


test("Academy project checklist restores and saves completion locally per course",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/workhub-academy-project:\x22\+course\.key/);
 assert.match(source,/localStorage\.getItem\(projectStorageKey\)/);
 assert.match(source,/projectState=\{checks:projectChecks\.map\(item=>item\.checked\),notes:projectNotes\.value\}/);
 assert.match(source,/projectNotes\.addEventListener\("input",saveProjectState\)/);
 assert.match(source,/projectState\.checks\[index\]===true/);
});


test("Academy project checklist exposes accessible visual completion progress",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/class=\\?"wh-academy-project-progress/);
 assert.match(source,/role=\\?"progressbar/);
 assert.match(source,/aria-valuemax/);
 assert.match(source,/aria-valuenow/);
 assert.match(source,/projectProgressFill\.style\.width=percent\+"%"/);
});


test("Academy remembers the last selected course and announces selection state accessibly",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/workhub-academy-last-course/);
 assert.match(source,/localStorage\.getItem\("workhub-academy-last-course"\)/);
 assert.match(source,/localStorage\.setItem\("workhub-academy-last-course",selectedAcademyCourseKey\)/);
 assert.match(source,/aria-pressed=/);
});


test("Academy project notes persist locally and are included in the exported worksheet",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/data-project-notes/);
 assert.match(source,/maxlength="5000"/);
 assert.match(source,/projectState\.notes=typeof saved\.notes==="string"\?saved\.notes:""/);
 assert.match(source,/projectNotes\.value\.trim\(\)\|\|"\(No notes added yet\.\)"/);
 assert.match(source,/Avoid confidential or sensitive information/);
});


test("Academy project notes show whether local saving succeeded",()=>{
 const source=fs.readFileSync("public/workspace-ui.js","utf8");
 assert.match(source,/data-project-save-status/);
 assert.match(source,/Saved on this device\./);
 assert.match(source,/Unable to save on this device\. Download your worksheet to keep a copy\./);
 assert.match(source,/projectSaveStatus\.textContent="Saved on this device\."/);
});
