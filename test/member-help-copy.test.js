const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const helpPage = fs.readFileSync(path.join(__dirname, '..', 'public', 'help.html'), 'utf8');

test('member Help Centre explains variable partner inventory and useful alternatives', () => {
  assert.match(helpPage, /Partner opportunities can change and may not always be available/);
  assert.match(helpPage, /If no partner opportunities are available, this does not mean your account is broken/);
  assert.match(helpPage, /Check the learning resources and official opportunity links/);
  assert.match(helpPage, /does not guarantee that new offers will appear/);
});

test('member Help Centre describes payment availability without exposing implementation details', () => {
  assert.match(helpPage, /Withdrawals may be temporarily unavailable/);
  assert.match(helpPage, /the wallet will show the applicable minimum, destination requirements and any fee/);
  for (const internalTerm of ['payout switch', 'PalPluss B2C', 'webhook secret', 'callback configuration', 'API credentials']) {
    assert.doesNotMatch(helpPage.toLowerCase(), new RegExp(internalTerm.toLowerCase()));
  }
});
