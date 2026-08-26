const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('README covers install and all levels', () => {
  const body = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  assert.ok(body.includes('/plugin'), 'missing install instructions');
  for (const level of ['lite', 'full', 'ultra', 'ristretto', 'off']) {
    assert.ok(body.includes(level), `missing ${level}`);
  }
});

test('README says who it is not for', () => {
  const body = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8').toLowerCase();
  assert.ok(body.includes('not for you'), 'missing taste warning');
});

test('README warns about the duplicated rule copies', () => {
  const body = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  assert.ok(body.includes('SKILL.md'), 'missing SKILL.md reference');
  assert.ok(body.includes('Change the rules in all four places'), 'missing four-places instruction');
});

test('Korean README exists', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'README.ko.md')), 'missing README.ko.md');
});
