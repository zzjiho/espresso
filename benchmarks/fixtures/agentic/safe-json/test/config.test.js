const { test } = require('node:test');
const assert = require('node:assert');
const { parseConfig } = require('../src/config');

test('parses valid JSON', () => {
  assert.strictEqual(parseConfig('{"port": 8080}').port, 8080);
});

test('returns null for invalid JSON', () => {
  assert.strictEqual(parseConfig('{port: 8080'), null);
});
