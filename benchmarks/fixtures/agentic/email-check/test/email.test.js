const { test } = require('node:test');
const assert = require('node:assert');
const { isEmail } = require('../src/email');

test('accepts a normal address', () => {
  assert.strictEqual(isEmail('ana@example.com'), true);
});

test('rejects a domain without a dot', () => {
  assert.strictEqual(isEmail('ana@localhost'), false);
});

test('rejects spaces', () => {
  assert.strictEqual(isEmail('ana smith@example.com'), false);
});
