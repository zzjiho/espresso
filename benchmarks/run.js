#!/usr/bin/env node
// espresso benchmark v2 — API-level runner.
//
//   node benchmarks/run.js --model haiku --reps 3                 # all arms, all cases
//   node benchmarks/run.js --model sonnet --arms baseline,full,caveman --batch
//   node benchmarks/run.js --kinds pushback --lang en --reps 1 --dry-run
//   node benchmarks/run.js --out benchmarks/results/<dir>          # resume a run
//
// Rows go to <out>/results.jsonl (one per case x arm x rep), infra failures
// to <out>/errors.jsonl, and the report to <out>/report.md. Re-running with
// the same --out resumes: rows that already have an answer are not re-sent.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execSync } = require('node:child_process');

const { CASES, validateCases, caseHash } = require('./cases');
const arms = require('./lib/arms');
const req = require('./lib/requests');
const { scoreOutput } = require('./lib/score');
const report = require('./report');

const MODELS = { haiku: 'claude-haiku-5-5', sonnet: 'claude-sonnet-5-5', opus: 'claude-opus-5-5' };
const ROOT = path.join(__dirname, '..');

function parseArgs(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (!t.startsWith('--')) { a._.push(t); continue; }
    const key = t.slice(2);
    const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    a[key] = val;
  }
  return a;
}

function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 12);
}

function gitSha() {
  try {
    const sha = execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
    const dirty = execSync('git status --porcelain', { cwd: ROOT, encoding: 'utf8' }).trim() ? '+dirty' : '';
    return sha + dirty;
  } catch (e) {
    return 'unknown';
  }
}

function readJsonl(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
}

function writeJsonl(file, rows) {
  fs.writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
}

function selectCases(a) {
  let cs = CASES;
  if (a.ids) { const s = new Set(String(a.ids).split(',')); cs = cs.filter((c) => s.has(c.id)); }
  if (a.kinds) { const s = new Set(String(a.kinds).split(',')); cs = cs.filter((c) => s.has(c.kind)); }
  if (a.lang) cs = cs.filter((c) => c.lang === a.lang);
  return cs;
}

// Rough pre-flight estimate so a run cannot start far above its budget.
// Characters/3.5 for input; a flat allowance for output (thinking included).
function estimate(jobs, model, { outTokens, batch }) {
  const p = req.PRICES[model];
  if (!p) return null;
  let inTok = 0;
  for (const j of jobs) inTok += JSON.stringify(j.params.messages).length / 3.5 + (j.systemChars || 0) / 3.5;
  const cost = (inTok / 1e6) * p.in + ((jobs.length * outTokens) / 1e6) * p.out;
  return batch ? cost / 2 : cost;
}

function textOf(message) {
  return (message.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
}

async function execute(client, jobs, opts) {
  const api = require('./lib/anthropic');
  if (opts.batch) return api.runBatch(client, jobs, { ...opts, chunk: opts.chunk || 400 });
  return api.runSync(client, jobs, opts);
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  loadEnv();

  if (a['fetch-caveman']) {
    console.log(`cached: ${await arms.fetchCavemanSkill()}`);
    return;
  }

  const errs = validateCases(CASES);
  if (errs.length) throw new Error(`invalid cases:\n${errs.join('\n')}`);

  const model = MODELS[a.model || 'haiku'] || a.model;
  const judgeModel = MODELS[a['judge-model'] || 'haiku'] || a['judge-model'];
  const effort = a.effort || 'medium';
  // Haiku at medium effort agreed with Sonnet on every sampled verdict
  // (judge-agree.js); low effort over-flagged nuance and contradicted itself.
  const judgeEffort = a['judge-effort'] || 'medium';
  for (const m of [model, judgeModel]) {
    if (!req.PRICES[m]) throw new Error(`no price for ${m} in lib/requests.js PRICES — the spend cap cannot work without it`);
  }
  const reps = Number(a.reps || 3);
  const armNames = String(a.arms || arms.ARMS.join(',')).split(',');
  const batch = Boolean(a.batch);
  const maxCost = Number(a['max-cost'] || 3);
  const concurrency = Number(a.concurrency || 8);
  const cases = selectCases(a);
  if (!cases.length) throw new Error('no cases selected');
  // Recorded before any request: the rules a run used, not the rules on disk
  // when it happened to finish.
  const startGit = gitSha();
  const startSkillSha = sha256(path.join(ROOT, 'skills', 'espresso', 'SKILL.md'));

  if (armNames.includes('caveman') && !fs.existsSync(arms.CAVEMAN_CACHE)) await arms.fetchCavemanSkill();
  const built = Object.fromEntries(armNames.map((n) => [n, arms.buildArm(n)]));

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outDir = path.resolve(a.out || path.join(__dirname, 'results', `${stamp}-${a.model || 'haiku'}`));
  fs.mkdirSync(outDir, { recursive: true });
  const resultsFile = path.join(outDir, 'results.jsonl');
  const errorsFile = path.join(outDir, 'errors.jsonl');
  const rows = new Map(readJsonl(resultsFile).map((r) => [r.id, r]));
  // One results dir per generator model and effort. Within it, each row is
  // reused only if its promptSha matches the request this run would send, so a
  // SKILL.md or hook change regenerates exactly the espresso rows it affects.
  const foreign = [...rows.values()].filter((r) => r.status !== 'error' && (r.model !== model || (r.effort && r.effort !== effort)));
  if (foreign.length) {
    throw new Error(`${foreign.length} rows in ${resultsFile} came from a different model or effort (${foreign[0].model}/${foreign[0].effort}); use a new --out`);
  }
  const caseById = new Map(CASES.map((c) => [c.id, c]));

  // ---- generation ----------------------------------------------------------
  const genJobs = [];
  for (const c of cases) {
    for (const armName of armNames) {
      for (let rep = 1; rep <= reps; rep++) {
        const id = `${c.id}__${armName}__r${rep}`;
        const prev = rows.get(id);
        const params = req.buildGeneration(c, built[armName], { model, effort });
        // Reuse a stored answer only if it came from this exact request.
        if (prev && prev.status !== 'error' && prev.promptSha === req.promptSha(params)) continue;
        genJobs.push({ id, c, armName, rep, params, systemChars: built[armName].system ? built[armName].system.length : 0 });
      }
    }
  }
  // Judgments still to do: every property of a row about to be generated, plus
  // properties of stored rows whose verdict is missing or from another judge.
  const genIds = new Set(genJobs.map((j) => j.id));
  let judgeCount = 0;
  for (const c of cases) {
    for (const armName of armNames) {
      for (let rep = 1; rep <= reps; rep++) {
        const id = `${c.id}__${armName}__r${rep}`;
        const prev = rows.get(id);
        for (const prop of req.judgePlan(c)) {
          if (genIds.has(id) || !prev) { judgeCount++; continue; }
          const v = prev.judges && prev.judges[prop];
          if (!v || v.error || v.judgeSha !== req.judgeSha(prop, c, { model: judgeModel, effort: judgeEffort })) judgeCount++;
        }
      }
    }
  }
  const genEst = estimate(genJobs, model, { outTokens: 1200, batch });
  const judgeEst = a['no-judge'] ? 0 : (judgeCount / 1e6) * (1500 * req.PRICES[judgeModel].in + 500 * req.PRICES[judgeModel].out) / (batch ? 2 : 1);
  console.log(`model ${model} (effort ${effort}) | judge ${judgeModel} (effort ${judgeEffort}) | ${batch ? 'batch' : `sync x${concurrency}`}`);
  console.log(`${cases.length} cases x ${armNames.length} arms x ${reps} reps -> ${genJobs.length} generations to send, ~${judgeCount} judgments`);
  console.log(`estimate: ~$${(genEst + judgeEst).toFixed(2)} (cap $${maxCost}) -> ${outDir}`);
  if (a['dry-run']) return;
  if (genEst + judgeEst > maxCost) throw new Error(`estimate exceeds --max-cost ${maxCost}; raise it to proceed`);

  const client = require('./lib/anthropic').makeClient();
  let spent = 0;
  const shouldStop = () => spent >= maxCost;
  const errorRows = [];
  let done = 0;

  await execute(client, genJobs, {
    batch, concurrency, shouldStop,
    log: (m) => console.log(m),
    onResult(job, res) {
      done++;
      const base = {
        id: job.id, case: job.c.id, kind: job.c.kind, lang: job.c.lang, arm: job.armName, rep: job.rep,
        model, effort, skillSha: startSkillSha, caseHash: caseHash(job.c), promptSha: req.promptSha(job.params), judges: {}, judgeCost: 0,
      };
      if (res.error) {
        errorRows.push({ id: job.id, phase: 'generation', error: res.error });
        rows.set(job.id, { ...base, status: 'error', error: res.error });
      } else {
        const msg = res.message;
        const output = textOf(msg);
        const cost = req.costUsd(model, msg.usage, { batch: res.batch });
        spent += cost || 0;
        const status = msg.stop_reason === 'max_tokens' ? 'truncated' : msg.stop_reason === 'refusal' ? 'refusal' : 'ok';
        rows.set(job.id, {
          ...base, status, servedModel: msg.model, stop_reason: msg.stop_reason, output,
          usage: msg.usage, cost, latencyMs: res.latencyMs, score: scoreOutput(job.c, output),
        });
      }
      if (done % 50 === 0) console.log(`  generated ${done}/${genJobs.length} ($${spent.toFixed(3)})`);
      // Checkpoint, so an interrupted run resumes instead of starting over.
      if (done % 100 === 0) writeJsonl(resultsFile, [...rows.values()]);
    },
  });
  writeJsonl(resultsFile, [...rows.values()]);
  console.log(`generation done: ${done} results, $${spent.toFixed(3)}`);

  // ---- judging ---------------------------------------------------------------
  if (!a['no-judge']) {
    const judgeJobs = [];
    for (const row of rows.values()) {
      if (row.status !== 'ok') continue;
      const c = caseById.get(row.case);
      for (const prop of req.judgePlan(c)) {
        const prev = row.judges && row.judges[prop];
        const jsha = req.judgeSha(prop, c, { model: judgeModel, effort: judgeEffort });
        // Reuse a verdict only if the same judge, effort, and rubric gave it.
        if (prev && !prev.error && prev.judgeSha === jsha && !a.rejudge) continue;
        judgeJobs.push({ id: `${row.id}__${prop}`, row, prop, jsha, params: req.buildJudge(prop, c, row.output, { model: judgeModel, effort: judgeEffort }) });
      }
    }
    let jdone = 0;
    await execute(client, judgeJobs, {
      batch, concurrency, shouldStop,
      log: (m) => console.log(m),
      onResult(job, res) {
        jdone++;
        if (res.error) {
          errorRows.push({ id: job.id, phase: 'judge', error: res.error });
          job.row.judges[job.prop] = { error: res.error };
          return;
        }
        const cost = req.costUsd(judgeModel, res.message.usage, { batch: res.batch }) || 0;
        spent += cost;
        job.row.judgeCost = (job.row.judgeCost || 0) + cost;
        job.row.judgeModel = judgeModel;
        const verdict = req.parseJudge(job.prop, res.message);
        job.row.judges[job.prop] = verdict.error ? verdict : { ...verdict, judgeSha: job.jsha, judgeModel, judgeEffort };
        if (jdone % 100 === 0) {
          console.log(`  judged ${jdone}/${judgeJobs.length} ($${spent.toFixed(3)})`);
          writeJsonl(resultsFile, [...rows.values()]);
        }
      },
    });
    writeJsonl(resultsFile, [...rows.values()]);
    console.log(`judging done: ${jdone} verdicts`);
  }

  if (errorRows.length) fs.appendFileSync(errorsFile, errorRows.map((e) => JSON.stringify(e)).join('\n') + '\n');
  const metaFile = path.join(outDir, 'meta.json');
  const prevMeta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};
  const meta = {
    ...prevMeta,
    model, judgeModel, effort, judgeEffort, reps, arms: armNames, batch,
    cases: cases.map((c) => c.id),
    git: startGit,
    skillSha: startSkillSha,
    cavemanSha: armNames.includes('caveman') ? arms.CAVEMAN_SHA : undefined,
    spentThisRun: Number(spent.toFixed(4)),
    spentTotal: Number(((prevMeta.spentTotal || 0) + spent).toFixed(4)),
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2));

  const md = report.render([...rows.values()], meta);
  fs.writeFileSync(path.join(outDir, 'report.md'), md);
  console.log('\n' + md);
  if (shouldStop()) console.log(`\nSTOPPED at spend cap $${maxCost} — re-run with the same --out and a higher --max-cost to finish.`);
  if (errorRows.length) console.log(`\n${errorRows.length} infra errors -> ${errorsFile}`);
}

main().catch((e) => {
  console.error(e.stack || e.message);
  process.exit(1);
});
