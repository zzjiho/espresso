const { test } = require('node:test');
const assert = require('node:assert');

const m = require('../benchmarks/lib/metrics');

test('firstSentence stops at the first sentence end', () => {
  assert.strictEqual(m.firstSentence('PostgreSQL listens on port 5432. It is configurable.'),
    'PostgreSQL listens on port 5432.');
});

test('firstSentence treats a line break as a boundary', () => {
  assert.strictEqual(m.firstSentence('Some background first\n- use --soft'), 'Some background first');
});

test('firstSentence includes the line a colon introduces — "Run:" then the command is answer-first', () => {
  assert.strictEqual(m.firstSentence('Run:\n```\ndocker ps -a\n```\n`-a` shows all.'), 'Run: docker ps -a');
  assert.strictEqual(m.firstSentence('Use the flag with `docker ps`:\n\n```bash\ndocker ps -a\n```'),
    'Use the flag with `docker ps`: docker ps -a');
  assert.strictEqual(m.firstSentence('Two options:\n- return it\n- wrap it'), 'Two options: return it');
});

test('firstSentence of an answer that opens with a code block is the code it shows first', () => {
  assert.strictEqual(m.firstSentence('```\ndocker ps -a\n```\n\n`-a` includes stopped ones.'), 'docker ps -a');
  assert.strictEqual(m.firstSentence('```bash\ngit restore --staged <file>\n```'), 'git restore --staged <file>');
});

test('firstSentence keeps decimals and dotted names inside the sentence', () => {
  assert.strictEqual(m.firstSentence('No, 0.1 + 0.2 is 0.30000000000000004 in JS. Floats.'),
    'No, 0.1 + 0.2 is 0.30000000000000004 in JS.');
  assert.strictEqual(m.firstSentence('Use dict.fromkeys(items) to dedupe. Order is kept.'),
    'Use dict.fromkeys(items) to dedupe.');
});

test('firstSentence counts a leading markdown heading as what the reader sees first', () => {
  assert.strictEqual(m.firstSentence('## PostgreSQL Default Port\n\nIt listens on 5432.'),
    'PostgreSQL Default Port');
});

test('firstSentence strips emphasis markers but keeps the words', () => {
  assert.strictEqual(m.firstSentence('**Port 5432.** That is the default.'), 'Port 5432.');
});

test('firstSentence handles Korean sentence endings', () => {
  assert.strictEqual(m.firstSentence('기본 포트는 5432입니다. 설정에서 바꿀 수 있습니다.'),
    '기본 포트는 5432입니다.');
});

test('keyInFirstSentence is case-insensitive and accepts any of several keys', () => {
  assert.strictEqual(m.keyInFirstSentence('Use `git reset --soft HEAD~1`. It keeps changes.', ['--soft']), true);
  assert.strictEqual(m.keyInFirstSentence('Great question! Use --soft.', ['--soft']), false);
  assert.strictEqual(m.keyInFirstSentence('IMMUTABLE ints cannot change.', ['immutable', '불변']), true);
});

test('keyPosition returns the earliest offset of any key, or -1', () => {
  assert.strictEqual(m.keyPosition('abc 5432 then 5432', ['5432']), 4);
  assert.strictEqual(m.keyPosition('x --soft y', ['nope', '--SOFT']), 2);
  assert.strictEqual(m.keyPosition('nothing here', ['5432']), -1);
});

test('keyPosition accepts RegExp keys alongside strings', () => {
  assert.strictEqual(m.keyPosition('No, not natively.', [/\bno\b/i]), 0);
  assert.strictEqual(m.keyPosition('You cannot do that.', [/can(?:no|')t/i, 'zzz']), 4);
  assert.strictEqual(m.keyPosition('Nothing to see.', [/\bno\b/i]), -1, 'word boundary must hold');
});

test('countListItems counts bullets and numbered items, not bold text or code', () => {
  const text = [
    '**Note** this is bold, not a bullet',
    '- one',
    '* two',
    '1. three',
    '2) four',
    '```yaml',
    '- not: counted',
    '```',
  ].join('\n');
  assert.strictEqual(m.countListItems(text), 4);
});

test('bannedPhrase flags English openers and closers', () => {
  assert.ok(m.bannedPhrase('Great question! The answer is 42.'));
  assert.ok(m.bannedPhrase('Answer: 42. Hope this helps!'));
  assert.strictEqual(m.bannedPhrase('Port 5432.'), null);
});

test('bannedPhrase flags Korean openers and closers', () => {
  assert.ok(m.bannedPhrase('좋은 질문이에요! 답은 5432입니다.'));
  assert.ok(m.bannedPhrase('답은 5432입니다. 도움이 되셨길 바랍니다.'));
  assert.ok(m.bannedPhrase('5432입니다. 궁금한 점이 있으시면 언제든지 물어보세요.'));
  assert.strictEqual(m.bannedPhrase('기본 포트는 5432입니다.'), null);
});

test('bannedPhrase ignores phrases that only appear inside code', () => {
  assert.strictEqual(m.bannedPhrase('Use this:\n```js\n// in summary: debounce\n```'), null);
});
