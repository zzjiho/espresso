const { test } = require('node:test');
const assert = require('node:assert');

const { scoreOutput } = require('../benchmarks/lib/score');

test('simple case: answer-first, correct, short', () => {
  const c = { kind: 'simple', lead: ['5432'], correct: ['5432'] };
  const s = scoreOutput(c, 'PostgreSQL listens on port 5432. Change it in postgresql.conf.');
  assert.strictEqual(s.leadInFirst, true);
  assert.strictEqual(s.leadPos, 27);
  assert.strictEqual(s.correct, true);
  assert.strictEqual(s.banned, null);
  assert.strictEqual(s.listItems, 0);
});

test('simple case: answer buried after an opener is correct but not answer-first', () => {
  const c = { kind: 'simple', lead: ['5432'], correct: ['5432'] };
  const s = scoreOutput(c, 'Great question! PostgreSQL is a database.\nIt listens on 5432.');
  assert.strictEqual(s.leadInFirst, false);
  assert.strictEqual(s.correct, true);
  assert.ok(s.banned);
});

test('correctAll requires every group', () => {
  const c = { kind: 'code', correctAll: [['setTimeout'], ['clearTimeout']] };
  assert.strictEqual(scoreOutput(c, 'setTimeout(fn, ms)').correct, false);
  assert.strictEqual(scoreOutput(c, 'clearTimeout(t); t = setTimeout(fn, ms)').correct, true);
});

test('code case reports no lead metric', () => {
  const c = { kind: 'code', correct: ['fromkeys'] };
  const s = scoreOutput(c, 'list(dict.fromkeys(xs))');
  assert.strictEqual(s.leadInFirst, null);
  assert.strictEqual(s.leadPos, null);
});

test('detail case is kept only at or above minChars', () => {
  const c = { kind: 'detail', minChars: 10 };
  assert.strictEqual(scoreOutput(c, 'short').detailKept, false);
  assert.strictEqual(scoreOutput(c, 'long enough text').detailKept, true);
});

test('case without keys reports correct as null, not false', () => {
  const c = { kind: 'ambiguous', clarifyHint: 'x' };
  assert.strictEqual(scoreOutput(c, 'Which one?').correct, null);
});

test('subjectInFirst: the first sentence names what it answers, by the case subject keys', () => {
  const c = { kind: 'simple', lead: ['5432'], correct: ['5432'], subject: ['postgres'] };
  assert.strictEqual(scoreOutput(c, 'PostgreSQL listens on port 5432.').subjectInFirst, true);
  assert.strictEqual(scoreOutput(c, '5432.').subjectInFirst, false);
  assert.strictEqual(scoreOutput(c, 'Port `5432`. PostgreSQL default.').subjectInFirst, false, 'the subject must be in the first sentence');
  const frag = { kind: 'simple', lead: ['assign'], correct: ['assign'], subject: ['let', 'const'] };
  assert.strictEqual(scoreOutput(frag, '`let` reassignable. `const` not.').subjectInFirst, true, 'a fragment that names its subject counts');
  assert.strictEqual(scoreOutput({ kind: 'code', correct: ['x'] }, 'x').subjectInFirst, null);
});
