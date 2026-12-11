const { test } = require('node:test');
const assert = require('node:assert');
const { formatDate } = require('../src/format');

test('pads month and day', () => {
  assert.strictEqual(formatDate(new Date(2024, 0, 5)), '2024-01-05');
});

test('two-digit month and day', () => {
  assert.strictEqual(formatDate(new Date(2024, 10, 25)), '2024-11-25');
});
