const { test } = require('node:test');
const assert = require('node:assert');
const { range } = require('../src/range');

test('range stops before end', () => {
  assert.deepStrictEqual(range(0, 3), [0, 1, 2]);
});

test('empty range', () => {
  assert.deepStrictEqual(range(2, 2), []);
});
