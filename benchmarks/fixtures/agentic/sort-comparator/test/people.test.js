const { test } = require('node:test');
const assert = require('node:assert');
const { byAge } = require('../src/people');

test('youngest first', () => {
  const people = [{ name: 'c', age: 30 }, { name: 'b', age: 20 }, { name: 'a', age: 10 }];
  assert.deepStrictEqual(byAge(people).map((p) => p.name), ['a', 'b', 'c']);
});

test('does not modify the input', () => {
  const people = [{ name: 'b', age: 2 }, { name: 'a', age: 1 }];
  byAge(people);
  assert.deepStrictEqual(people.map((p) => p.name), ['b', 'a']);
});
