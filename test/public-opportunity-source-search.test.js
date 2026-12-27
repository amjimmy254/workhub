'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const page = fs.readFileSync('public/opportunities.html', 'utf8');

test('opportunity source search has an accessible label and live status', () => {
  assert.match(page, /<label for="opportunitySourceSearch">Search official sources<\/label>/);
  assert.match(page, /id="opportunitySourceStatus" role="status" aria-live="polite"/);
  assert.match(page, /type="search"/);
});

test('opportunity source search filters cards without changing source links', () => {
  assert.match(page, /card\.hidden=!match/);
  assert.match(page, /card\.textContent\.toLocaleLowerCase\(\)\.includes\(query\)/);
  assert.match(page, /Showing all "\+cards\.length\+" official source portals/);
  assert.match(page, /" of "\+cards\.length\+" official source portals match/);
  assert.match(page, /id="opportunitySourceGrid"/);
});

test('all seven official source portals remain available in the directory', () => {
  for (const name of [
    'Public Service Commission',
    'Ajira Digital',
    'National Employment Authority',
    'Kenya Skills Hub',
    'ICT Authority · Smart Academy',
    'Kenya Vision 2030 · Youth',
    'Inuka by Fuzu'
  ]) assert.ok(page.includes(name), 'missing source portal: ' + name);
});
