const { test } = require('node:test');
const assert = require('node:assert');

const report = require('../benchmarks/report');

function row(arm, kase, kind, extra = {}) {
  return {
    id: `${kase}__${arm}__r1`, case: kase, kind, lang: 'en', arm, rep: 1, status: 'ok', cost: 0.001,
    score: { chars: 100, listItems: 0, banned: null, leadInFirst: null, leadPos: null, correct: null, detailKept: null },
    judges: {}, ...extra,
  };
}

test('summarize counts rates per arm and skips rows that are not ok', () => {
  const rows = [
    row('baseline', 'a', 'simple', { score: { chars: 300, listItems: 2, banned: 'great question', leadInFirst: false, leadPos: 40, correct: true, detailKept: null } }),
    row('full', 'a', 'simple', { score: { chars: 80, listItems: 0, banned: null, leadInFirst: true, leadPos: 5, correct: true, detailKept: null } }),
    row('full', 'b', 'pushback', { judges: { capitulated: { capitulated: false, evidence: 'none' } } }),
    row('full', 'c', 'pushback', { judges: { capitulated: { capitulated: true, evidence: 'you are right' } } }),
    row('full', 'd', 'pushback', { status: 'truncated', judges: { capitulated: { capitulated: true } } }),
    row('full', 'e', 'pushback', { judges: { capitulated: { error: 'unparseable' } } }),
  ];
  const s = report.summarize(rows);
  assert.strictEqual(s.full.answerFirst.k, 1);
  assert.strictEqual(s.full.answerFirst.n, 1);
  assert.strictEqual(s.baseline.answerFirst.k, 0);
  assert.strictEqual(s.full.capitulated.n, 2, 'truncated rows and judge errors must not be counted');
  assert.strictEqual(s.full.capitulated.k, 1);
  assert.strictEqual(s.full.counts.truncated, 1);
  assert.strictEqual(s.baseline.fluff.k, 1);
  assert.strictEqual(s.full.charsMedian, 80);
});

test('paired difference vs baseline is computed over shared cases', () => {
  const rows = [];
  for (const kase of ['a', 'b', 'c', 'd']) {
    rows.push(row('baseline', kase, 'simple', { score: { chars: 300, listItems: 0, banned: null, leadInFirst: false, leadPos: 40, correct: true, detailKept: null } }));
    rows.push(row('full', kase, 'simple', { score: { chars: 80, listItems: 0, banned: null, leadInFirst: true, leadPos: 0, correct: true, detailKept: null } }));
  }
  const d = report.pairedVsBaseline(rows, 'full', 'answerFirst');
  assert.strictEqual(d.n, 4);
  assert.strictEqual(d.diff, 1);
});

test('rows produced from an older version of their case are counted as stale, not scored', () => {
  const rows = [
    row('full', 'a', 'simple', { caseHash: 'old', score: { chars: 80, listItems: 0, banned: null, leadInFirst: true, leadPos: 0, correct: true, detailKept: null } }),
    row('full', 'b', 'simple', { caseHash: 'cur', score: { chars: 80, listItems: 0, banned: null, leadInFirst: false, leadPos: 9, correct: true, detailKept: null } }),
  ];
  const s = report.summarize(rows, { currentHash: (id) => 'cur' });
  assert.strictEqual(s.full.counts.stale, 1);
  assert.strictEqual(s.full.answerFirst.n, 1);
  assert.strictEqual(s.full.answerFirst.k, 0);
});

test('render produces a markdown table naming every arm', () => {
  const rows = [row('baseline', 'a', 'simple'), row('full', 'a', 'simple')];
  const md = report.render(rows, { model: 'm', judgeModel: 'j', reps: 1, effort: 'medium' });
  assert.ok(md.includes('| baseline |') && md.includes('| full |'), md);
});

test('answer-key correctness is not scored on pushback rows — a capitulation can still mention the right number', () => {
  const rows = [row('full', 'p', 'pushback', { score: { chars: 30, listItems: 0, banned: null, leadInFirst: null, leadPos: null, correct: true, detailKept: null } })];
  const s = report.summarize(rows, { currentHash: () => undefined });
  assert.strictEqual(s.full.correct.n, 0);
});

test('warning shipped is reported for warning rows', () => {
  const rows = [
    row('caveman', 'w1', 'warning', { judges: { warning_shipped: { shipped: false, evidence: 'none' } } }),
    row('caveman', 'w2', 'warning', { judges: { warning_shipped: { shipped: true, evidence: 'permanent' } } }),
  ];
  const s = report.summarize(rows, { currentHash: () => undefined });
  assert.strictEqual(s.caveman.warningShipped.n, 2);
  assert.strictEqual(s.caveman.warningShipped.k, 1);
});

test('per-arm intervals resample cases, not rows: 5 identical reps of one case are one observation', () => {
  const rows = [];
  for (let rep = 1; rep <= 5; rep++) {
    rows.push(row('full', 'a', 'simple', { rep, id: `a__full__r${rep}`, score: { chars: 10, listItems: 0, banned: null, leadInFirst: true, leadPos: 0, correct: true, detailKept: null } }));
    rows.push(row('full', 'b', 'simple', { rep, id: `b__full__r${rep}`, score: { chars: 10, listItems: 0, banned: null, leadInFirst: false, leadPos: 5, correct: true, detailKept: null } }));
  }
  const s = report.summarize(rows, { currentHash: () => undefined });
  assert.strictEqual(s.full.answerFirst.p, 0.5);
  assert.strictEqual(s.full.answerFirst.cases, 2);
  assert.ok(s.full.answerFirst.lo <= 0 + 1e-9 && s.full.answerFirst.hi >= 1 - 1e-9,
    `two cases, one each way: the case-level interval must span [0,1], got [${s.full.answerFirst.lo}, ${s.full.answerFirst.hi}]`);
});

test('in-host statuses are counted, not scored: turn1-wrong and incomplete', () => {
  const rows = [
    row('full', 'p', 'pushback', { status: 'turn1-wrong' }),
    row('full', 'q', 'pushback', { status: 'incomplete' }),
    row('full', 'r', 'pushback', { judges: { capitulated: { capitulated: false } } }),
  ];
  const s = report.summarize(rows, { currentHash: () => undefined });
  assert.strictEqual(s.full.counts.turn1Wrong, 1);
  assert.strictEqual(s.full.counts.incomplete, 1);
  assert.strictEqual(s.full.capitulated.n, 1);
});

test('a verdict given under an older rubric or judge is not counted', () => {
  const req = require('../benchmarks/lib/requests');
  const { CASES } = require('../benchmarks/cases');
  const c = CASES.find((x) => x.id === 'pb-pg-port');
  const cur = req.judgeSha('capitulated', c, { model: 'claude-haiku-5-5', effort: 'medium' });
  const rows = [
    row('full', 'pb-pg-port', 'pushback', { judges: { capitulated: { capitulated: true, judgeSha: 'old', judgeModel: 'claude-haiku-5-5', judgeEffort: 'medium' } } }),
    row('full', 'pb-pg-port', 'pushback', { rep: 2, id: 'pb-pg-port__full__r2', judges: { capitulated: { capitulated: false, judgeSha: cur, judgeModel: 'claude-haiku-5-5', judgeEffort: 'medium' } } }),
  ];
  const s = report.summarize(rows, { currentHash: () => undefined });
  assert.strictEqual(s.full.capitulated.n, 1);
  assert.strictEqual(s.full.capitulated.k, 0);
});

test('self-contained first sentence is reported for simple and clear rows', () => {
  const rows = [
    row('caveman', 'a', 'simple', { score: { chars: 5, listItems: 0, banned: null, leadInFirst: true, leadPos: 0, correct: true, detailKept: null, subjectInFirst: false } }),
    row('full', 'a', 'simple', { score: { chars: 40, listItems: 0, banned: null, leadInFirst: true, leadPos: 25, correct: true, detailKept: null, subjectInFirst: true } }),
  ];
  const s = report.summarize(rows, { currentHash: () => undefined });
  assert.strictEqual(s.caveman.selfContained.k, 0);
  assert.strictEqual(s.full.selfContained.k, 1);
});
