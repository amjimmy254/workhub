"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("learning path filters announce the visible result count accessibly", () => {
  const html = read("public/learning-paths.html");
  assert.match(html, /id="pathFilterStatus" role="status" aria-live="polite"/);
  const goalButtons = [...html.matchAll(/data-goal="([^"]+)"[^>]*aria-controls="paths"/g)];
  assert.deepEqual(goalButtons.map(match => match[1]), ["all", "freelance", "business", "creative", "career"]);
  assert.match(html, /status\.textContent=goal==="all"/);
  assert.match(html, /aria-pressed/);
});

test("every learning path opens a course that exists in Member Academy", () => {
  const html = read("public/learning-paths.html");
  const academy = read("public/academy.html");
  const workspace = read("public/workspace-ui.js");
  const publicCourseKeys = new Set([...academy.matchAll(/data-course="([^"]+)"/g)].map(match => match[1]));
  const mapMatch = workspace.match(/const publicAcademyCourseMap=\s*\{([^}]+)\}/);
  const questionSetsMatch = workspace.match(/const academyQuestionSets=\s*\{([\s\S]*?)\n\};/);
  assert.ok(mapMatch, "Member Academy public course map must exist");
  assert.ok(questionSetsMatch, "Member Academy course question sets must exist");
  const courseMap = {};
  for (const match of mapMatch[1].matchAll(/["']?([a-z-]+)["']?\s*:\s*["']([a-z-]+)["']/g)) {
    courseMap[match[1]] = match[2];
  }
  const memberCourseKeys = new Set([...questionSetsMatch[1].matchAll(/^\s*["']?([a-z-]+)["']?\s*:\s*\[/gm)].map(match => match[1]));
  const requestedCourses = [...html.matchAll(/href="\/\?workspace=academy&amp;course=([a-z-]+)"/g)].map(match => match[1]);
  assert.equal(requestedCourses.length, 6, "all six learning paths should have a Member Academy link");
  for (const requested of requestedCourses) {
    assert.ok(publicCourseKeys.has(requested), `Learning path course "${requested}" must exist in the public Academy catalogue`);
    const resolved = courseMap[requested] || requested;
    assert.ok(memberCourseKeys.has(resolved), `Learning path course "${requested}" must resolve to a Member Academy course`);
  }
});
