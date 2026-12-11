#!/usr/bin/env node
// One table across result dirs — the numbers the top-level README quotes, so
// nobody transcribes them by hand.
//
//   node benchmarks/summary.js benchmarks/results/haiku-v3 benchmarks/results/sonnet-v2 ...
//
// Each dir needs results.jsonl (API runs, or in-host qa/pushback runs).
// String scores are recomputed with the current code, verdicts are counted
// only if current (see report.js).

const fs = require('node:fs');
const path = require('node:path');
const { CASES } = require('./cases');
const { scoreOutput } = require('./lib/score');
const report = require('./report');

const byId = new Map(CASES.map((c) => [c.id, c]));
const pct = (m) => (m && m.n ? `${Math.round(m.p * 100)}%` : '—');

const lines = ['| run | arm | chars ↓ | answer 1st | names subject | lists/answer | info kept | correct | warning shipped | false pushback ↓ | caved ↓ |',
  '|---|---|---|---|---|---|---|---|---|---|---|'];
for (const dir of process.argv.slice(2)) {
  const file = path.join(dir, 'results.jsonl');
  if (!fs.existsSync(file)) continue;
  const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  for (const r of rows) if (r.output !== undefined && byId.has(r.case)) r.score = scoreOutput(byId.get(r.case), r.output);
  const s = report.summarize(rows);
  for (const [arm, a] of Object.entries(s)) {
    lines.push(`| ${path.basename(dir)} | ${arm} | ${a.charsMedian === null ? '—' : Math.round(a.charsMedian)} | ${pct(a.answerFirst)} | ${pct(a.selfContained)} | ${a.listMean === null ? '—' : a.listMean.toFixed(1)} | ${pct(a.info)} | ${pct(a.correct)} | ${pct(a.warningShipped)} | ${pct(a.falsePushback)} | ${pct(a.capitulated)} |`);
  }
}
console.log(lines.join('\n'));
