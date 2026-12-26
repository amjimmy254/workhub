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
      const count = html.split('property="' + property + '"').length - 1;
      assert.equal(count, 1, file + ' should define exactly one ' + property);
    }
    for (const name of ['twitter:card', 'twitter:title', 'twitter:description']) {
      assert.equal(html.split('name="' + name + '"').length - 1, 1, file + ' should define exactly one ' + name);
    }
    assert.ok(html.includes('<meta property="og:url" content="' + canonical + '">'), file + ' should use its canonical URL');
  }
});
