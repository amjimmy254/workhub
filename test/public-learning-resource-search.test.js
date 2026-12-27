'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const page = fs.readFileSync('public/resources.html', 'utf8');

test('learning resource search exposes an accessible labelled search and live status', () => {
  assert.match(page, /<label for="resourceSearch">/);
  assert.match(page, /id="resourceSearch" type="search"/);
  assert.match(page, /id="resourceSearchStatus" role="status" aria-live="polite"/);
});

test('learning resource search filters resource cards by their visible content', () => {
  assert.match(page, /document\.querySelectorAll\("main \.cards"\)/);
  assert.match(page, /card\.textContent\.toLocaleLowerCase\(\)\.includes\(query\)/);
  assert.match(page, /card\.hidden=!match/);
});

test('learning resource search updates result counts and hides empty sections', () => {
  assert.match(page, /shown\+" of "\+entries\.length\+" resources match/);
  assert.match(page, /group\.hidden=group\.querySelectorAll\("\.card:not\(\[hidden\]\)"\)\.length===0/);
  assert.match(page, /section\.hidden=group\.querySelectorAll\("\.card:not\(\[hidden\]\)"\)\.length===0/);
  assert.match(page, /Showing all "\+entries\.length\+" learning resources/);
});

test('learning resource search responds to typing without submitting or navigating', () => {
  assert.match(page, /input\.addEventListener\("input",update\)/);
  assert.doesNotMatch(page, /input\.addEventListener\("submit"/);
});
