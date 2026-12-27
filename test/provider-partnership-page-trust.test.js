'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const page = fs.readFileSync('public/provider-partnerships.html', 'utf8');

test('provider partnership page describes WORKHUB without implying provider approval', () => {
  assert.match(page, /Kenyan digital opportunities and practical-learning platform/);
  assert.match(page, /subject to provider review, technical assessment and written campaign permissions/);
  assert.match(page, /not a claim of approval by any provider/);
  assert.match(page, /does not guarantee that an activity will be available/);
});

test('provider partnership page does not publish unsupported audience or performance figures', () => {
  assert.match(page, /does not publish estimated or invented audience numbers/);
  assert.match(page, /with their measurement period, source and definitions stated clearly/);
  assert.doesNotMatch(page, /\b(?:\d{1,3}(?:,\d{3})+|\d+\s*(?:members|users|visitors|conversions))\b/i);
});

test('provider contact is consistent and the public policy links are present', () => {
  assert.match(page, /mailto:partnerships@workhub\.co\.ke/);
  assert.match(page, /href="\/privacy"/);
  assert.match(page, /href="\/terms"/);
});

test('external provider information links, when present, use safe new-tab attributes', () => {
  const externalLinks = page.match(/<a\b[^>]*href="https:\/\/[^"]+"[^>]*>/g) || [];
  for (const link of externalLinks) {
    if (/target="_blank"/.test(link)) {
      assert.match(link, /rel="[^"]*noopener[^"]*"/);
      assert.match(link, /rel="[^"]*noreferrer[^"]*"/);
    }
  }
});
