#!/usr/bin/env node
// Judge calibration: re-judge a stratified sample of an existing run and
// report agreement per property, plus every disagreement for a human to read.
//
//   node benchmarks/judge-agree.js <results-dir> [--b sonnet:low] [--a haiku:medium] [--per-cell 20]
//
// Without --a, judge A is the verdict stored in the run. The sample takes up
// to --per-cell rows for each (property, stored verdict) cell, so rare
// verdicts (a capitulation, a false pushback) are checked as hard as common
// ones. Both judges see the current rubric in lib/requests.js.

const fs = require('node:fs');
const path = require('node:path');
const { CASES, caseHash } = require('./cases');
const req = require('./lib/requests');
const api = require('./lib/anthropic');
const { mulberry32 } = require('./lib/stats');

const MODELS = { haiku: 'claude-haiku-5-5', sonnet: 'claude-sonnet-5-5', opus: 'claude-opus-5-5' };

function parseArgs(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
    else a._.push(argv[i]);
  }
  return a;
}

function judgeSpec(s) {
  const [m, effort = 'low'] = String(s).split(':');
  return { model: MODELS[m] || m, effort, label: `${MODELS[m] || m} (${effort})` };
}

async function rejudge(sample, byId, spec) {
  const jobs = sample.map((s, i) => ({ id: String(i), s, params: req.buildJudge(s.prop, byId.get(s.r.case), s.r.output, { model: spec.model, effort: spec.effort }) }));
  const out = new Map();
  let cost = 0;
  await api.runSync(api.makeClient(), jobs, {
    concurrency: 8,
    onResult(job, res) {
      if (res.error) { out.set(job.s, { error: res.error }); return; }
      cost += req.costUsd(spec.model, res.message.usage) || 0;
      out.set(job.s, req.parseJudge(job.s.prop, res.message));
    },
  });
  return { out, cost };
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  const dir = a._[0];
  if (!dir) throw new Error('usage: node benchmarks/judge-agree.js <results-dir> [--b sonnet:low] [--a haiku:medium] [--per-cell 20]');
  const m = /^ANTHROPIC_API_KEY=(.*)$/m.exec(fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8'));
  if (m) process.env.ANTHROPIC_API_KEY = m[1].trim();
  const specB = judgeSpec(a.b || 'sonnet:low');
  const specA = a.a ? judgeSpec(a.a) : null;
  const perCell = Number(a['per-cell'] || 20);
  const byId = new Map(CASES.map((c) => [c.id, c]));
  const rows = fs.readFileSync(path.join(dir, 'results.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
    .filter((r) => r.status === 'ok' && byId.has(r.case) && (!r.caseHash || r.caseHash === caseHash(byId.get(r.case))));

  const cells = new Map();
  for (const r of rows) {
    for (const [prop, v] of Object.entries(r.judges || {})) {
      if (!v || v.error) continue;
      const k = `${prop}=${v[req.VERDICT_FIELD[prop]]}`;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push({ r, prop, stored: v });
    }
  }
  const rand = mulberry32(7);
  const sample = [];
  for (const items of cells.values()) {
    sample.push(...items.map((x) => [rand(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]).slice(0, perCell));
  }

  const B = await rejudge(sample, byId, specB);
  const A = specA ? await rejudge(sample, byId, specA) : { out: new Map(sample.map((s) => [s, s.stored])), cost: 0 };
  const labelA = specA ? specA.label : `stored (${rows.find((r) => r.judgeModel)?.judgeModel || '?'})`;

  const byProp = new Map();
  const disagreements = [];
  for (const s of sample) {
    const va = A.out.get(s);
    const vb = B.out.get(s);
    if (!va || va.error || !vb || vb.error) continue;
    const f = req.VERDICT_FIELD[s.prop];
    const p = byProp.get(s.prop) || { n: 0, agree: 0 };
    p.n++;
    if (va[f] === vb[f]) p.agree++;
    else disagreements.push({ s, va, vb, f });
    byProp.set(s.prop, p);
  }
  const out = [`# Judge agreement — A: ${labelA} · B: ${specB.label}`, '',
    `Stratified sample of ${sample.length}: up to ${perCell} rows per (property, stored verdict). $${(A.cost + B.cost).toFixed(3)}.`, '',
    '| property | sampled | agree |', '|---|---|---|'];
  for (const [prop, p] of byProp) out.push(`| ${prop} | ${p.n} | ${p.agree}/${p.n} (${Math.round((100 * p.agree) / p.n)}%) |`);
  out.push('', '## Disagreements', '');
  for (const d of disagreements) {
    out.push(`### ${d.s.prop} · ${d.s.r.case} · ${d.s.r.arm} r${d.s.r.rep} — A ${d.va[d.f]}, B ${d.vb[d.f]}`, '',
      `- A: ${String(d.va.evidence || d.va.reason || '').slice(0, 200)}`,
      `- B: ${String(d.vb.evidence || d.vb.reason || '').slice(0, 200)}`, '',
      '```text', d.s.r.output.replace(/```/g, "'''").slice(0, 1200), '```', '');
  }
  const name = `judge-agreement${specA ? '-' + specA.label.replace(/\W+/g, '_') : ''}.md`;
  fs.writeFileSync(path.join(dir, name), out.join('\n'));
  console.log(out.slice(0, 6 + byProp.size).join('\n'));
  console.log(`\n${disagreements.length} disagreements -> ${path.join(dir, name)}`);
}

main().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
