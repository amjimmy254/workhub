"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const academy = fs.readFileSync(path.join(__dirname, "..", "public", "academy.html"), "utf8");

test("every public Academy course contains three substantive lesson note sections", () => {
  const courses = [...academy.matchAll(/<article class="course" data-course="([^"]+)">([\s\S]*?)<\/article>/g)];
  assert.equal(courses.length, 8, "the public Academy should retain its eight learning paths");
  for (const [, key, content] of courses) {
    const notes = [...content.matchAll(/<div class="lesson-notes">([\s\S]*?)<\/div>/g)];
    assert.equal(notes.length, 3, key + " should have notes for all three lessons");
    for (const [, body] of notes) {
      assert.match(body, /<h4>A CV|<h4>What|<h4>Define|<h4>Understand|<h4>Build|<h4>Design|<h4>Use|<h4>Start|<h4>Choose|<h4>Make|<h4>Keep|<h4>A portfolio|<h4>Agree|<h4>Verify|<h4>Treat|<h4>Protect|<h4>Listening|<h4>Feedback|<h4>Know|<h4>Trust|<h4>Tailor|<h4>Show|<h4>Moderate|<h4>Plan/i);
      assert.ok(body.length > 850, key + " lesson notes must be substantive, not a short placeholder");
      assert.match(body, /<h4>Try it<\/h4>/, key + " lesson must include a practice activity");
      assert.match(body, /<h4>Common mistakes<\/h4>|<h4>Accessibility notes<\/h4>/, key + " lesson must explain common mistakes or accessibility checks");
    }
  }
});

test("public Academy offers an optional offline notes download and print-to-PDF path", () => {
  assert.equal((academy.match(/<button[^>]*data-download-notes/g) || []).length, 8);
  assert.match(academy, /Download lesson notes/);
  assert.match(academy, /Print \/ Save as PDF/);
  assert.match(academy, /role="status" aria-live="polite"/);
  assert.match(academy, /new Blob\(\[source\],\{type:"text\/html;charset=utf-8"\}\)/);
});

test("lesson notes preserve existing course progress and assessment logic", () => {
  assert.match(academy, /workhub-academy-progress-v1/);
  assert.match(academy, /correctAnswers/);
  assert.match(academy, /data-assignment-done/);
  assert.match(academy, /data-certificate/);
});
