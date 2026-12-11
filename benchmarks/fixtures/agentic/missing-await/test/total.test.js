const { test } = require('node:test');
const assert = require('node:assert');
const { total } = require('../src/total');

test('sums prices', async () => {
  assert.strictEqual(await total(['apple', 'pear']), 7);
});

test('empty basket is zero', async () => {
  assert.strictEqual(await total([]), 0);
});
