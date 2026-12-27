"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("member Academy supplies substantial notes for every existing course lesson", () => {
  const routes = read("workspace-routes.js");
  const start = routes.indexOf("const academyLessonNoteOverrides = ");
  const end = routes.indexOf(";\n  for (const [courseKey, notes]", start);
  assert.ok(start >= 0 && end > start, "founder-approved lesson note overrides must be declared");
  const notes = JSON.parse(routes.slice(start + "const academyLessonNoteOverrides = ".length, end));
  assert.equal(Object.keys(notes).length, 10, "all ten member learning tracks must be covered");
  let total = 0;
  for (const [courseKey, lessons] of Object.entries(notes)) {
    assert.ok([3, 4].includes(lessons.length), courseKey + " retains its expected lesson count");
    for (const body of lessons) {
      assert.ok(body.length >= 700, courseKey + " lesson notes must be substantive");
      assert.match(body, /PRACTICE|TRY IT/i, courseKey + " lesson must include a practice activity");
      assert.match(body, /COMMON MISTAKES|COMMON ERRORS|SAFETY|PRIVACY|ACCESSIBILITY|SECURITY|QUALITY/i, courseKey + " lesson must include quality or safety guidance");
      total++;
    }
  }
  assert.equal(total, 29, "all 29 existing member lessons must have substantive notes");
  assert.match(routes, /course\.lessons\.forEach\(\(lesson, index\) => \{ lesson\.body = notes\[index\]; \}\)/);
});

test("member Academy lesson reader preserves note paragraphs and offers full-course downloads", () => {
  const ui = read("public/workspace-ui.js");
  assert.match(ui, /data-download-course-notes/);
  assert.match(ui, /new Blob\(\[lines\.join\(/);
  assert.ok(ui.includes('link.download="workhub-academy-"+course.key+"-lesson-notes.txt"'));
  assert.match(ui, /white-space:pre-line;line-height:1\.75/);
  assert.match(ui, /role=\x22status\x22 aria-live=\x22polite\x22/);
});

test("member Academy lesson notes do not change assessment or reward conditions", () => {
  const routes = read("workspace-routes.js");
  const ui = read("public/workspace-ui.js");
  assert.match(routes, /academy_lesson_progress/);
  assert.match(routes, /academy_reward_pools/);
  assert.match(ui, /course\.lessons\.length/);
  assert.match(ui, /academyQuestionSets\[course\.key\]/);
  assert.match(ui, /whAcademyReward/);
});
