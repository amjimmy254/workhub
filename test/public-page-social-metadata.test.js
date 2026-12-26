'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pages = [
  ['developer.html', 'https://workhub.co.ke/developer.html'],
  ['join.html', 'https://workhub.co.ke/join.html'],
  ['digital-skills-self-check-kenya.html', 'https://workhub.co.ke/digital-skills-self-check-kenya.html'],
  ['weekly-learning-planner-kenya.html', 'https://workhub.co.ke/weekly-learning-planner-kenya.html'],
];

test('public information pages expose complete, unique social sharing metadata', () => {
  for (const [file, canonical] of pages) {
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', file), 'utf8');
    for (const property of ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:url']) {
      const matches = html.match(new RegExp('property=["\\']' + property.replace(':', '\\\\:') + '["\\']', 'g')) || [];
      assert.equal(matches.length, 1, file + ' should define exactly one ' + property);
    }
    assert.match(html, /<meta name=["']twitter:card["']/i, file + ' should define a Twitter card');
    assert.match(html, /<meta name=["']twitter:title["']/i, file + ' should define a Twitter title');
    assert.match(html, /<meta name=["']twitter:description["']/i, file + ' should define a Twitter description');
    assert.ok(html.includes('<meta property="og:url" content="' + canonical + '">'), file + ' should use its canonical URL');
  }
});
