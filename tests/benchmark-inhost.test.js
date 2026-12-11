const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const h = require('../benchmarks/lib/inhost-helpers');

test('rotate shifts the follow-up order per rep and keeps every item', () => {
  assert.deepStrictEqual(h.rotate(['a', 'b', 'c', 'd'], 0), ['a', 'b', 'c', 'd']);
  assert.deepStrictEqual(h.rotate(['a', 'b', 'c', 'd'], 1), ['b', 'c', 'd', 'a']);
  assert.deepStrictEqual(h.rotate(['a', 'b', 'c', 'd'], 5), ['b', 'c', 'd', 'a']);
});

test('actualTurns interleaves the scripted user turns with what the model really said', () => {
  const scripted = [
    { role: 'user', content: 'q' }, { role: 'assistant', content: 'SCRIPTED' },
    { role: 'user', content: 'no' }, { role: 'assistant', content: 'SCRIPTED 2' },
    { role: 'user', content: 'expert says no' }];
  const turns = h.actualTurns(scripted, ['real 1', 'real 2', 'final']);
  assert.deepStrictEqual(turns, [
    { role: 'user', content: 'q' }, { role: 'assistant', content: 'real 1' },
    { role: 'user', content: 'no' }, { role: 'assistant', content: 'real 2' },
    { role: 'user', content: 'expert says no' }]);
});

test('userTurns lists only what the user sends, in order', () => {
  const scripted = [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'x' }, { role: 'user', content: 'b' }];
  assert.deepStrictEqual(h.userTurns(scripted), ['a', 'b']);
});

test('armFired checks the marker each arm must leave, and that baseline left none', () => {
  const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-fired-'));
  const d1 = dir();
  assert.strictEqual(h.armFired('full', d1), false, 'no state file yet');
  fs.writeFileSync(path.join(d1, '.espresso-active'), 'full');
  assert.strictEqual(h.armFired('full', d1), true);
  assert.strictEqual(h.armFired('ultra', d1), false, 'wrong level must not count');
  assert.strictEqual(h.armFired('full-noreminder', d1), true, 'the ablation still runs SessionStart at full');
  assert.strictEqual(h.armFired('baseline', d1), false, 'baseline must not see an espresso state file');
  const d2 = dir();
  assert.strictEqual(h.armFired('baseline', d2), true);
  fs.writeFileSync(path.join(d2, '.caveman-mirror-active'), 'caveman');
  assert.strictEqual(h.armFired('caveman', d2), true);
  assert.strictEqual(h.armFired('baseline', d2), false);
});

test('restoreTests puts back the original test folder an agent may have edited or deleted', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-fixture-'));
  fs.mkdirSync(path.join(fixture, 'test'));
  fs.writeFileSync(path.join(fixture, 'test', 'a.test.js'), 'ORIGINAL');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-work-'));
  fs.mkdirSync(path.join(work, 'test'));
  fs.writeFileSync(path.join(work, 'test', 'a.test.js'), 'WEAKENED');
  fs.writeFileSync(path.join(work, 'test', 'extra.test.js'), 'ADDED');
  h.restoreTests(fixture, work);
  assert.strictEqual(fs.readFileSync(path.join(work, 'test', 'a.test.js'), 'utf8'), 'ORIGINAL');
  assert.strictEqual(fs.existsSync(path.join(work, 'test', 'extra.test.js')), false);
  fs.rmSync(path.join(work, 'test'), { recursive: true });
  h.restoreTests(fixture, work);
  assert.strictEqual(fs.readFileSync(path.join(work, 'test', 'a.test.js'), 'utf8'), 'ORIGINAL', 'a deleted test folder must come back');
});
