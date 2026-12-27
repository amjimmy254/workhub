'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const page = fs.readFileSync('public/resources.html', 'utf8');

test('learning resource search exposes an accessible label and live result count', () => {
  assert.match(page, /<label for="resourceSearch">/);
  assert.match(page, /id="resourceSearchStatus" role="status" aria-live="polite"/);
});

test('resource search can hide unmatched cards and empty resource groups', () => {
  assert.match(page, /card\.hidden=!match/);
  assert.match(page, /group\.hidden=group\.querySelectorAll\("\.card:not\(\[hidden\]\)"\)\.length===0/);
  assert.match(page, /\[hidden\]\s*\{\s*display\s*:\s*none\s*!important\s*;?\s*\}/);
});

test('resource search reports the number of matching learning resources', () => {
  assert.match(page, /shown\+" of "\+entries\.length\+" resources match/);
  assert.match(page, /Showing all "\+entries\.length\+" learning resources/);
});
