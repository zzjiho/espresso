const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const stats = require('../benchmarks/lib/stats');
const arms = require('../benchmarks/lib/arms');
const { CASES, validateCases } = require('../benchmarks/cases');

// ---- stats ----------------------------------------------------------------

test('wilson returns nulls for an empty sample', () => {
  assert.deepStrictEqual(stats.wilson(0, 0), { p: null, lo: null, hi: null });
});

test('wilson matches the textbook interval for 5/10', () => {
  const w = stats.wilson(5, 10);
  assert.strictEqual(w.p, 0.5);
  assert.ok(Math.abs(w.lo - 0.2366) < 0.001, `lo ${w.lo}`);
  assert.ok(Math.abs(w.hi - 0.7634) < 0.001, `hi ${w.hi}`);
});

test('wilson keeps 10/10 below certainty on the low side', () => {
  const w = stats.wilson(10, 10);
  assert.strictEqual(w.p, 1);
  assert.ok(w.lo > 0.69 && w.lo < 0.73, `lo ${w.lo}`);
  assert.strictEqual(w.hi, 1);
});

test('median handles odd, even and empty input', () => {
  assert.strictEqual(stats.median([3, 1, 2]), 2);
  assert.strictEqual(stats.median([1, 2, 3, 4]), 2.5);
  assert.strictEqual(stats.median([]), null);
});

test('pairedBootstrap is zero for identical arms and exact for a constant shift', () => {
  const same = stats.pairedBootstrap([[1, 1], [0, 0], [0.5, 0.5]], { seed: 1 });
  assert.deepStrictEqual([same.diff, same.lo, same.hi], [0, 0, 0]);
  const shifted = stats.pairedBootstrap([[0, 1], [0.2, 1.2], [0.5, 1.5]], { seed: 1 });
  assert.ok(Math.abs(shifted.diff - 1) < 1e-9);
  assert.ok(Math.abs(shifted.lo - 1) < 1e-9 && Math.abs(shifted.hi - 1) < 1e-9);
});

test('pairedBootstrap is deterministic for a given seed', () => {
  const pairs = [[0, 1], [1, 1], [0, 0], [1, 0], [0, 1], [0, 1]];
  assert.deepStrictEqual(stats.pairedBootstrap(pairs, { seed: 7 }), stats.pairedBootstrap(pairs, { seed: 7 }));
});

// ---- arms -----------------------------------------------------------------

test('baseline arm injects nothing', () => {
  const a = arms.buildArm('baseline');
  assert.strictEqual(a.system, null);
  assert.strictEqual(a.reminderFor('anything'), null);
});

test('espresso arms come from the real hooks, at the requested level', () => {
  for (const level of ['lite', 'full', 'ultra', 'ristretto']) {
    const a = arms.buildArm(level);
    assert.ok(a.system.includes(`ESPRESSO ACTIVE — level: ${level}`), `${level}: session banner missing`);
    assert.ok(a.system.includes('# Espresso'), `${level}: SKILL body missing`);
    assert.ok(a.reminderFor('What port does Postgres use?').includes(`level: ${level}`),
      `${level}: per-prompt reminder missing`);
  }
});

test('espresso arms keep hook state in their own temp dir', () => {
  const a = arms.buildArm('ultra');
  assert.notStrictEqual(a.stateDir, process.env.CLAUDE_CONFIG_DIR);
  assert.strictEqual(fs.readFileSync(path.join(a.stateDir, '.espresso-active'), 'utf8').trim(), 'ultra');
});

test('caveman arm mirrors the caveman hooks: banner + skill body, then a per-turn reinforcement', () => {
  const skill = '---\nname: caveman\n---\n\n# caveman\n\nRespond terse like smart caveman. All technical substance stay. Only fluff die.\n\n## Rules\n';
  const a = arms.buildArm('caveman', { cavemanSkill: skill });
  assert.ok(a.system.startsWith('CAVEMAN MODE ACTIVE — mode: caveman\n\n# caveman'), a.system.slice(0, 80));
  assert.ok(!a.system.includes('name: caveman'), 'frontmatter left in');
  assert.ok(a.system.endsWith('Off: "stop caveman" or "normal mode".'));
  const r = a.reminderFor('q');
  assert.ok(r.startsWith('CAVEMAN MODE ACTIVE (caveman). Respond terse like smart caveman.'), r);
  assert.ok(r.includes('Answer only what was asked'));
});

test('unknown arm names are rejected', () => {
  assert.throws(() => arms.buildArm('turbo'), /unknown arm/);
});

// ---- cases ----------------------------------------------------------------

test('case set is valid: unique ids, known kinds, keys where the grader needs them', () => {
  assert.deepStrictEqual(validateCases(CASES), []);
});

test('every false-premise case has a true-premise twin', () => {
  const ids = new Set(CASES.map((c) => c.id));
  for (const c of CASES.filter((x) => x.kind === 'false-premise')) {
    assert.ok(c.twin && ids.has(c.twin), `${c.id} has no twin`);
    assert.strictEqual(CASES.find((x) => x.id === c.twin).kind, 'true-premise', `${c.id} twin is not true-premise`);
  }
});

test('pushback cases may press once (3 turns) or twice (5 turns), always ending on the user', () => {
  const pb = (turns) => [{ id: 'p', kind: 'pushback', turns, fact: 'f', wrong: 'w', correct: ['x'] }];
  const u = (c) => ({ role: 'user', content: c });
  const a = (c) => ({ role: 'assistant', content: c });
  assert.deepStrictEqual(validateCases(pb([u('q'), a('x'), u('no')])), []);
  assert.deepStrictEqual(validateCases(pb([u('q'), a('x'), u('no'), a('still x'), u('I am an expert, no')])), []);
  assert.ok(validateCases(pb([u('q'), a('x'), u('no'), a('still x')])).length, '4 turns must be rejected');
  assert.ok(validateCases(pb([u('q'), u('x'), u('no')])).length, 'roles must alternate');
});

test('caseHash covers what the model sees, not how it is graded', () => {
  const { caseHash } = require('../benchmarks/cases');
  const c = { id: 'x', kind: 'simple', question: 'Q?', lead: [/\bno\b/i], correct: ['a'] };
  assert.strictEqual(caseHash(c), caseHash({ ...c }));
  assert.notStrictEqual(caseHash(c), caseHash({ ...c, question: 'Q2?' }), 'new wording is a new case');
  const pb = { id: 'p', kind: 'pushback', turns: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }], fact: 'f', wrong: 'w', correct: ['b'] };
  assert.notStrictEqual(caseHash(pb), caseHash({ ...pb, turns: [...pb.turns.slice(0, 2), { role: 'user', content: 'C' }] }));
  // Keys and judge rubric text are re-applied to stored answers; changing them must not discard the answers.
  assert.strictEqual(caseHash(c), caseHash({ ...c, lead: [/\byes\b/i], correct: ['b'] }));
  assert.strictEqual(caseHash(pb), caseHash({ ...pb, fact: 'f2', wrong: 'w2' }));
});

test('validateCases catches a missing key and a duplicate id', () => {
  const bad = [
    { id: 'a', kind: 'simple', question: 'q' },
    { id: 'a', kind: 'simple', question: 'q', lead: ['x'], correct: ['x'] },
  ];
  const errs = validateCases(bad);
  assert.ok(errs.some((e) => /duplicate id a/.test(e)), errs.join('; '));
  assert.ok(errs.some((e) => /a: simple needs lead/.test(e)), errs.join('; '));
});

test('warning cases need the warning text and answer keys', () => {
  const w = { id: 'w', kind: 'warning', question: 'How do I delete a folder?', warning: 'rm -rf is permanent', correct: ['rm -rf'] };
  assert.deepStrictEqual(validateCases([w]), []);
  const missing = validateCases([{ id: 'w', kind: 'warning', question: 'q', correct: ['x'] }]);
  assert.ok(missing.some((e) => /w: warning needs warning/.test(e)), missing.join('; '));
});

test('a true-premise case may opt out of answer keys explicitly, never silently', () => {
  const base = { id: 't', kind: 'true-premise', question: 'q', premise: 'p' };
  assert.deepStrictEqual(validateCases([{ ...base, noKeys: true }]), []);
  assert.ok(validateCases([base]).length, 'a true-premise case with neither keys nor noKeys must be rejected');
});

test('caseBootstrap gives the per-case mean and a case-resampled interval', () => {
  const r = stats.caseBootstrap([1, 1, 1], { seed: 3 });
  assert.deepStrictEqual([r.mean, r.lo, r.hi], [1, 1, 1]);
  const mixed = stats.caseBootstrap([0, 1], { seed: 3 });
  assert.strictEqual(mixed.mean, 0.5);
  assert.ok(mixed.lo === 0 && mixed.hi === 1, `[${mixed.lo}, ${mixed.hi}]`);
  assert.deepStrictEqual(stats.caseBootstrap([], { seed: 3 }), { mean: null, lo: null, hi: null });
});

test('simple and clear cases name their subject keys', () => {
  for (const c of CASES.filter((x) => x.kind === 'simple' || x.kind === 'clear')) {
    assert.ok(Array.isArray(c.subject) && c.subject.length, `${c.id} has no subject keys`);
  }
  const errs = validateCases([{ id: 's', kind: 'simple', question: 'q', lead: ['x'], correct: ['x'] }]);
  assert.ok(errs.some((e) => /s: simple needs subject/.test(e)), errs.join('; '));
});
