'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const page = fs.readFileSync('public/opportunities.html', 'utf8');

test('opportunity centre links job seekers directly to the official NEAIMS portal', () => {
  assert.match(page, /href="https:\/\/neaims\.go\.ke\/"[^>]*>Open NEAIMS jobs portal/);
  assert.match(page, /href="https:\/\/nea\.go\.ke\/"[^>]*>Verify agencies and read NEA guidance/);
  assert.match(page, /Check recruitment agency accreditation/);
});

test('opportunity centre surfaces official skills and apprenticeship discovery paths', () => {
  assert.match(page, /href="https:\/\/posttraining\.go\.ke\/home"/);
  assert.match(page, /href="https:\/\/posttraining\.go\.ke\/find-apprenticeships"/);
  assert.match(page, /href="https:\/\/posttraining\.go\.ke\/find-talent"/);
  assert.match(page, /href="https:\/\/posttraining\.go\.ke\/career-information-brief"/);
});

test('opportunity source review date is current and does not imply individual listings are verified', () => {
  assert.match(page, /NEAIMS, Kenya Skills Hub, Inuka, PSC, Ajira Digital, Smart Academy and Kenya Vision 2030 links reviewed: 2 January 2027/);
  assert.match(page, /"dateModified":"2027-01-02"/);
  assert.match(page, /No individual vacancy or scholarship is currently being advertised as verified on this page/);
  assert.match(page, /not a claim that every vacancy or programme on them is currently open/);
});

test('external opportunity source links use safe new-tab relationship attributes', () => {
  const links = page.match(/<a href="https:\/\/[^"]+" target="_blank" rel="noopener noreferrer">/g) || [];
  assert.ok(links.length >= 10, 'expected official source links to use safe target and rel attributes');
});


test('opportunity centre presents Inuka accurately as a free digital-ready work programme', () => {
  assert.match(page, /href="https:\/\/inuka\.fuzu\.com\/"[^>]*>Explore Inuka and check eligibility/);
  assert.match(page, /aged 18–35/);
  assert.match(page, /No job is guaranteed/);
  assert.match(page, /candidates should never pay to apply/);
  assert.match(page, /href="https:\/\/inuka\.fuzu\.com\/terms"/);
});


test('Smart Academy card links members to partner training and distinguishes course types', () => {
  assert.match(page, /href="https:\/\/www\.smartacademy\.go\.ke\/partner-training\/"[^>]*>Browse partner-backed training/);
  assert.match(page, /free partner-backed, subsidised and paid training/i);
});
