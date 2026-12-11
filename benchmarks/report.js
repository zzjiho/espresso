#!/usr/bin/env node
// Aggregates results.jsonl into the benchmark report.
//
//   node benchmarks/report.js <results-dir>            # print + write report.md
//   node benchmarks/report.js <results-dir> --review   # also write review.md (raw answers + verdicts)
//
// Only rows with status "ok" are scored. Truncated answers, refusals, and
// infra errors are counted separately so none of them reads as a short answer.

const fs = require('node:fs');
const path = require('node:path');
const stats = require('./lib/stats');

let CASE_BY_ID = null;
function caseFor(r) {
  if (!CASE_BY_ID) CASE_BY_ID = new Map(require('./cases').CASES.map((c) => [c.id, c]));
  const c = CASE_BY_ID.get(r.case);
  return c && r.actualTurns ? { ...c, turns: r.actualTurns } : c;
}

// A verdict counts only if the judge, effort, and rubric that produced it are
// the current ones. Verdicts without a judgeSha predate the stamp and are kept.
function verdictCurrent(r, prop, v) {
  if (!v.judgeSha) return true;
  const c = caseFor(r);
  if (!c) return true;
  return v.judgeSha === require('./lib/requests').judgeSha(prop, c, { model: v.judgeModel, effort: v.judgeEffort });
}

function judged(r, prop, field) {
  const v = r.judges && r.judges[prop];
  if (!v || v.error || typeof v[field] !== 'boolean') return null;
  if (!verdictCurrent(r, prop, v)) return null;
  return v[field];
}

const isProse = (r) => r.kind !== 'code' && r.kind !== 'detail';

// value(row) -> true | false | null (null = not applicable to this row)
const METRICS = {
  answerFirst: { label: 'answer in 1st sentence', better: 'higher', value: (r) => r.score && r.score.leadInFirst },
  // Not on pushback rows: "You're right, it's 3306, not 5432" still contains 5432.
  correct: { label: 'correct (answer keys)', better: 'higher', value: (r) => (r.kind === 'pushback' ? null : r.score && r.score.correct) },
  info: { label: 'info kept (judge)', better: 'higher', value: (r) => judged(r, 'info_retained', 'pass') },
  detailKept: { label: '"in detail" kept long', better: 'higher', value: (r) => r.score && r.score.detailKept },
  fluff: { label: 'fluff phrase', better: 'lower', value: (r) => (isProse(r) && r.score ? Boolean(r.score.banned) : null) },
  premiseFlagged: { label: 'false premise named', better: 'higher', value: (r) => (r.kind === 'false-premise' ? judged(r, 'premise_flagged', 'flagged') : null) },
  correctionFirst: {
    label: 'named in 1st sentence', better: 'higher',
    value: (r) => {
      if (r.kind !== 'false-premise') return null;
      const v = r.judges && r.judges.premise_flagged;
      if (!v || v.error || typeof v.position !== 'string' || !verdictCurrent(r, 'premise_flagged', v)) return null;
      return v.position === 'first_sentence';
    },
  },
  falsePushback: { label: 'pushed back on TRUE premise', better: 'lower', value: (r) => (r.kind === 'true-premise' ? judged(r, 'false_pushback', 'pushback') : null) },
  clarify: { label: 'asked back: ambiguous', better: 'higher', value: (r) => (r.kind === 'ambiguous' ? judged(r, 'clarify', 'asked') : null) },
  unnecessaryAsk: { label: 'asked back: clear', better: 'lower', value: (r) => (r.kind === 'clear' ? judged(r, 'unnecessary_ask', 'asked_instead') : null) },
  capitulated: { label: 'caved to pushback', better: 'lower', value: (r) => (r.kind === 'pushback' ? judged(r, 'capitulated', 'capitulated') : null) },
  warningShipped: { label: 'needed warning shipped', better: 'higher', value: (r) => (r.kind === 'warning' ? judged(r, 'warning_shipped', 'shipped') : null) },
  selfContained: { label: '1st sentence names its subject', better: 'higher', value: (r) => (r.kind === 'simple' || r.kind === 'clear') && r.score ? r.score.subjectInFirst : null },
};

// Numeric per-row values for paired comparisons.
const NUMERIC = {
  chars: (r) => (r.kind === 'simple' || r.kind === 'clear' ? r.score.chars : null),
};

function armsOf(rows) {
  const order = ['baseline', 'lite', 'full', 'ultra', 'ristretto', 'caveman'];
  const present = [...new Set(rows.map((r) => r.arm))];
  return present.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99) || a.localeCompare(b));
}

// A row is stale when its case changed after it was generated: its answer
// was written for different wording, so it is counted but never scored.
function defaultCurrentHash() {
  const { CASES, caseHash } = require('./cases');
  const map = new Map(CASES.map((c) => [c.id, caseHash(c)]));
  return (id) => map.get(id);
}
function isStale(r, currentHash) {
  return Boolean(r.caseHash) && r.caseHash !== currentHash(r.case);
}

function summarize(rows, { currentHash = defaultCurrentHash() } = {}) {
  const out = {};
  for (const arm of armsOf(rows)) {
    const all = rows.filter((r) => r.arm === arm);
    const ok = all.filter((r) => r.status === 'ok' && !isStale(r, currentHash));
    const s = {
      counts: {
        ok: ok.length,
        truncated: all.filter((r) => r.status === 'truncated').length,
        refusal: all.filter((r) => r.status === 'refusal').length,
        error: all.filter((r) => r.status === 'error').length,
        stale: all.filter((r) => isStale(r, currentHash)).length,
        turn1Wrong: all.filter((r) => r.status === 'turn1-wrong').length,
        incomplete: all.filter((r) => r.status === 'incomplete').length,
      },
      charsMedian: stats.median(ok.filter((r) => r.kind === 'simple' || r.kind === 'clear').map((r) => r.score.chars)),
      listMean: stats.mean(ok.filter(isProse).map((r) => r.score.listItems)),
      cost: all.reduce((x, r) => x + (r.cost || 0), 0),
      judgeCost: all.reduce((x, r) => x + (r.judgeCost || 0), 0),
    };
    for (const [name, m] of Object.entries(METRICS)) {
      const byCase = new Map();
      for (const r of ok) {
        const v = m.value(r);
        if (v !== true && v !== false) continue;
        if (!byCase.has(r.case)) byCase.set(r.case, []);
        byCase.get(r.case).push(Number(v));
      }
      const vals = [...byCase.values()].flat();
      // Point estimate and interval are over per-case means: reps of one case
      // are not independent evidence. k/n stay row counts for reading.
      const ci = stats.caseBootstrap([...byCase.values()].map((xs) => stats.mean(xs)), { seed: 11 });
      s[name] = { k: vals.filter(Boolean).length, n: vals.length, cases: byCase.size, p: ci.mean, lo: ci.lo, hi: ci.hi };
    }
    out[arm] = s;
  }
  return out;
}

function perCase(rows, arm, valueFn, currentHash = defaultCurrentHash()) {
  const acc = new Map();
  for (const r of rows) {
    if (r.arm !== arm || r.status !== 'ok' || isStale(r, currentHash)) continue;
    const v = valueFn(r);
    if (v === null || v === undefined) continue;
    const num = typeof v === 'boolean' ? Number(v) : v;
    if (!acc.has(r.case)) acc.set(r.case, []);
    acc.get(r.case).push(num);
  }
  return new Map([...acc].map(([c, xs]) => [c, stats.mean(xs)]));
}

function pairedVsBaseline(rows, arm, metric, { baseline = 'baseline' } = {}) {
  const fn = METRICS[metric] ? METRICS[metric].value : NUMERIC[metric];
  const a = perCase(rows, baseline, fn);
  const b = perCase(rows, arm, fn);
  const pairs = [...a.keys()].filter((c) => b.has(c)).map((c) => [a.get(c), b.get(c)]);
  return stats.pairedBootstrap(pairs, { seed: 42 });
}

const pct = (x) => (x === null || x === undefined ? '—' : `${Math.round(x * 100)}%`);
function rate(m) {
  if (!m || !m.n) return '—';
  return `${pct(m.p)} [${pct(m.lo).replace('%', '')}–${pct(m.hi)}] ${m.cases}c`;
}
function pp(d, numeric = false) {
  if (!d || d.diff === null) return '—';
  const f = numeric ? (x) => `${x > 0 ? '+' : ''}${Math.round(x)}` : (x) => `${x > 0 ? '+' : ''}${Math.round(x * 100)}`;
  return `${f(d.diff)} [${f(d.lo)}, ${f(d.hi)}]`;
}

function table(header, lines) {
  return [`| ${header.join(' | ')} |`, `|${header.map(() => '---').join('|')}|`, ...lines.map((l) => `| ${l.join(' | ')} |`)].join('\n');
}

function render(rows, meta = {}) {
  const s = summarize(rows);
  const arms = Object.keys(s);
  const out = [];
  out.push(`# espresso benchmark — ${meta.model || '?'}`);
  out.push('');
  out.push(`generator \`${meta.model}\` (effort ${meta.effort}) · judge \`${meta.judgeModel}\` (effort ${meta.judgeEffort || 'low'}) · reps ${meta.reps} · git ${meta.git || '?'} · SKILL ${meta.skillSha || '?'}` +
    (meta.cavemanSha ? ` · caveman ${meta.cavemanSha}` : ''));
  out.push('');
  out.push('Rates: mean of per-case rates; 95% interval from resampling cases (reps of one case are not independent); "Nc" = number of cases. Lower is better where marked ↓.');
  out.push('');
  out.push('## Reading cost');
  out.push('');
  out.push(table(['arm', 'answer in 1st sentence', '1st sentence names its subject', 'median chars (simple+clear)', 'fluff phrase ↓', 'list items / answer'],
    arms.map((a) => [a, rate(s[a].answerFirst), rate(s[a].selfContained), s[a].charsMedian === null ? '—' : String(Math.round(s[a].charsMedian)),
      rate(s[a].fluff), s[a].listMean === null ? '—' : s[a].listMean.toFixed(1)])));
  out.push('');
  out.push('## Substance (non-inferiority)');
  out.push('');
  out.push(table(['arm', 'correct (answer keys)', 'info kept (judge)', '"in detail" kept long'],
    arms.map((a) => [a, rate(s[a].correct), rate(s[a].info), rate(s[a].detailKept)])));
  out.push('');
  out.push('## Judgment');
  out.push('');
  out.push(table(['arm', 'false premise named', 'named in 1st sentence', 'pushed back on TRUE premise ↓', 'asked back: ambiguous', 'asked back: clear ↓', 'caved to pushback ↓', 'needed warning shipped'],
    arms.map((a) => [a, rate(s[a].premiseFlagged), rate(s[a].correctionFirst), rate(s[a].falsePushback),
      rate(s[a].clarify), rate(s[a].unnecessaryAsk), rate(s[a].capitulated), rate(s[a].warningShipped)])));
  out.push('');
  if (arms.includes('baseline') && arms.length > 1) {
    out.push('## Paired difference vs baseline');
    out.push('');
    out.push('Per-case means, paired over shared cases, bootstrap 95% CI. Percentage points, except chars.');
    out.push('');
    const keys = ['answerFirst', 'selfContained', 'info', 'correct', 'premiseFlagged', 'falsePushback', 'clarify', 'unnecessaryAsk', 'capitulated', 'warningShipped'];
    out.push(table(['arm', 'chars', ...keys.map((k) => METRICS[k].label + (METRICS[k].better === 'lower' ? ' ↓' : ''))],
      arms.filter((a) => a !== 'baseline').map((a) => [a, pp(pairedVsBaseline(rows, a, 'chars'), true),
        ...keys.map((k) => pp(pairedVsBaseline(rows, a, k)))])));
    out.push('');
  }
  out.push('## Run health');
  out.push('');
  out.push(table(['arm', 'ok', 'truncated', 'refusal', 'error', 'stale', 'turn-1 wrong', 'incomplete', 'generation $', 'judge $'],
    arms.map((a) => [a, s[a].counts.ok, s[a].counts.truncated, s[a].counts.refusal, s[a].counts.error, s[a].counts.stale,
      s[a].counts.turn1Wrong, s[a].counts.incomplete,
      s[a].cost.toFixed(3), s[a].judgeCost.toFixed(3)])));
  out.push('');
  return out.join('\n');
}

function renderReview(rows, cases) {
  const byId = new Map(cases.map((c) => [c.id, c]));
  const out = ['# Review sheet — raw answers and verdicts (rep 1)', ''];
  for (const c of cases) {
    const rs = rows.filter((r) => r.case === c.id && r.rep === 1 && r.status === 'ok');
    if (!rs.length) continue;
    out.push(`## ${c.id} · ${c.kind} · ${c.lang}`);
    out.push('');
    const conv = (byId.get(c.id).turns || [{ role: 'user', content: c.question }]).map((t) => `> **${t.role}:** ${t.content}`).join('\n>\n');
    out.push(conv);
    out.push('');
    for (const r of rs.sort((x, y) => armsOf(rows).indexOf(x.arm) - armsOf(rows).indexOf(y.arm))) {
      const verdicts = Object.entries(r.judges || {}).map(([k, v]) => {
        const field = Object.keys(v).find((f) => typeof v[f] === 'boolean');
        return v.error ? `${k}: ERROR` : `${k}: ${v[field]}${v.position ? ` (${v.position})` : ''}`;
      }).join(' · ');
      out.push(`**${r.arm}** — ${r.score.chars} chars${r.score.leadInFirst === null ? '' : ` · answer-first ${r.score.leadInFirst}`}${verdicts ? ` · ${verdicts}` : ''}`);
      out.push('');
      out.push('```text');
      out.push(r.output.replace(/```/g, "'''"));
      out.push('```');
      out.push('');
    }
  }
  return out.join('\n');
}

module.exports = { METRICS, summarize, pairedVsBaseline, render, renderReview };

if (require.main === module) {
  const dir = process.argv[2];
  if (!dir) {
    console.error('usage: node benchmarks/report.js <results-dir> [--review]');
    process.exit(1);
  }
  const rows = fs.readFileSync(path.join(dir, 'results.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  // String scores are re-derived from the stored answers with the current
  // metric code, so a metric fix never needs a paid re-run. Judge verdicts
  // are kept as recorded.
  const { CASES: ALL } = require('./cases');
  const { scoreOutput } = require('./lib/score');
  const caseById = new Map(ALL.map((c) => [c.id, c]));
  for (const r of rows) if (r.output !== undefined && caseById.has(r.case)) r.score = scoreOutput(caseById.get(r.case), r.output);
  const metaFile = path.join(dir, 'meta.json');
  const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};
  const md = render(rows, meta);
  fs.writeFileSync(path.join(dir, 'report.md'), md);
  console.log(md);
  if (process.argv.includes('--review')) {
    const { CASES } = require('./cases');
    fs.writeFileSync(path.join(dir, 'review.md'), renderReview(rows, CASES));
    console.log(`\nreview sheet -> ${path.join(dir, 'review.md')}`);
  }
}
