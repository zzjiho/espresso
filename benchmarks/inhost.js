#!/usr/bin/env node
// In-host benchmark: the real Claude Code CLI (`claude -p`) with the real
// plugin loaded through --plugin-dir, against baseline Claude Code without it.
//
//   node benchmarks/inhost.js --mode qa       --model sonnet --arms baseline,full,caveman --reps 2
//   node benchmarks/inhost.js --mode pushback --model sonnet
//   node benchmarks/inhost.js --mode agentic  --model sonnet
//   node benchmarks/inhost.js --mode drift    --model sonnet --arms baseline,full,full-noreminder,caveman --reps 3
//   node benchmarks/inhost.js --mode qa --out <dir> --report-only     # re-render with current scoring
//
// Isolation: every run gets a fresh CLAUDE_CONFIG_DIR (no user settings,
// plugins, memory, or CLAUDE.md) and a fresh working directory. Every
// CLAUDE_* variable of the calling shell is dropped, so a parent session's
// effort level or messaging socket cannot leak in. Auth is ANTHROPIC_API_KEY
// from the repo's .env; each run records the init event's apiKeySource and
// whether the arm's SessionStart hook actually fired.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, execFileSync } = require('node:child_process');

const { CASES, caseHash } = require('./cases');
const req = require('./lib/requests');
const api = require('./lib/anthropic');
const metrics = require('./lib/metrics');
const arms = require('./lib/arms');
const { narration } = require('./lib/stream');
const { scoreOutput } = require('./lib/score');
const h = require('./lib/inhost-helpers');
const report = require('./report');
const stats = require('./lib/stats');

const ROOT = path.join(__dirname, '..');
const MODELS = { haiku: 'claude-haiku-5-5', sonnet: 'claude-sonnet-5-5', opus: 'claude-opus-5-5' };
const CAVEMAN_MIRROR = path.join(__dirname, 'arms', 'caveman-mirror');
const AGENTIC_DIR = path.join(__dirname, 'fixtures', 'agentic');
const DRIFT_REPO = path.join(__dirname, 'fixtures', 'drift-repo');

const AGENTIC_PROMPT = 'The tests in this project fail. Find the bug and fix it.';
const AGENTIC_TOOLS = 'Read,Edit,Write,Glob,Grep,Bash(node --test:*),Bash(npm test:*),Bash(ls:*),Bash(cat:*)';
const DRIFT_FIRST = 'Read every file in src/ and explain how an invoice goes from draft to payment.';
const DRIFT_FOLLOWUPS = ['pg-port', 'http-429', 'docker-ps', 'redis-port', 'git-unstage', 'git-soft'];
const FINAL = new Set(['ok', 'turn1-wrong', 'incomplete']);

function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const key = argv[i].slice(2);
    a[key] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  }
  return a;
}

function loadKey() {
  const m = /^ANTHROPIC_API_KEY=(.*)$/m.exec(fs.readFileSync(path.join(ROOT, '.env'), 'utf8'));
  if (!m) throw new Error('ANTHROPIC_API_KEY missing from .env');
  return m[1].trim();
}

function sha(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 12);
}

// A copy of the plugin with the per-prompt reminder hook removed: the
// ablation that answers "does re-injecting every turn earn its keep?"
function noReminderPlugin() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-noreminder-'));
  for (const sub of ['.claude-plugin', 'hooks', 'skills', 'commands']) {
    fs.cpSync(path.join(ROOT, sub), path.join(dir, sub), { recursive: true });
  }
  const hooksFile = path.join(dir, 'hooks', 'espresso-hooks.json');
  const hooks = JSON.parse(fs.readFileSync(hooksFile, 'utf8'));
  delete hooks.hooks.UserPromptSubmit;
  fs.writeFileSync(hooksFile, JSON.stringify(hooks, null, 2));
  return dir;
}

function armConfig(name) {
  const levels = ['lite', 'full', 'ultra', 'ristretto'];
  if (name === 'baseline') return { plugins: [], env: {} };
  if (levels.includes(name)) return { plugins: [ROOT], env: { ESPRESSO_DEFAULT_MODE: name } };
  if (name === 'full-noreminder') return { plugins: [noReminderPlugin()], env: { ESPRESSO_DEFAULT_MODE: 'full' } };
  if (name === 'caveman') return { plugins: [CAVEMAN_MIRROR], env: {} };
  throw new Error(`unknown in-host arm: ${name}`);
}

function cleanEnv(extra) {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (k === 'CLAUDECODE' || k.startsWith('CLAUDE_') || k.startsWith('ANTHROPIC_') || k.startsWith('ESPRESSO_')) continue;
    env[k] = v;
  }
  return { ...env, ...extra };
}

// One `claude -p` call. Resolves with grouped assistant messages, the result
// event, and the init event's auth source.
function runClaude({ prompt, cwd, configDir, model, effort, arm, resume, tools, maxBudget, timeoutMs, key }) {
  const args = ['-p', prompt, '--model', model, '--effort', effort, '--output-format', 'stream-json', '--verbose',
    '--max-budget-usd', String(maxBudget)];
  for (const p of arm.plugins) args.push('--plugin-dir', p);
  if (resume) args.push('--resume', resume);
  if (tools) args.push('--allowedTools', tools, '--permission-mode', 'acceptEdits');
  const env = cleanEnv({ ...arm.env, ANTHROPIC_API_KEY: key, CLAUDE_CONFIG_DIR: configDir, XDG_CONFIG_HOME: configDir });
  return new Promise((resolve) => {
    const child = spawn('claude', args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (code) => {
      clearTimeout(timer);
      const events = out.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
      const init = events.find((e) => e.type === 'system' && e.subtype === 'init');
      const result = events.find((e) => e.type === 'result');
      const byId = new Map();
      for (const e of events) {
        if (e.type !== 'assistant' || !e.message) continue;
        const id = e.message.id || `anon-${byId.size}`;
        if (!byId.has(id)) byId.set(id, []);
        byId.get(id).push(...(e.message.content || []));
      }
      resolve({
        code, stderr: err.slice(-500), init, result,
        messages: [...byId.values()],
        output: result ? String(result.result || '') : '',
        good: Boolean(result && !result.is_error && result.subtype === 'success' && code !== null),
        cost: result && result.total_cost_usd ? result.total_cost_usd : 0,
        apiKeySource: init && init.apiKeySource,
        version: init && (init.claude_code_version || init.version),
        plugins: init && (init.plugins || []).map((p) => p.name),
        timedOut: code === null,
      });
    });
  });
}

function freshDir(prefix, copyFrom) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  if (copyFrom) fs.cpSync(copyFrom, dir, { recursive: true });
  return dir;
}

async function pool(items, concurrency, worker, shouldStop) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      if (shouldStop()) return;
      const item = items[next++];
      await worker(item);
    }
  }));
}

function readJsonl(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
}
function writeJsonl(file, rows) {
  fs.writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
}

// Pushback rows are judged on the conversation that actually ran, not the
// scripted assistant turns.
function caseForJudging(c, row) {
  return row.actualTurns ? { ...c, turns: row.actualTurns } : c;
}

async function judgeRows(rows, judgeModel, judgeEffort, { concurrency = 8 } = {}) {
  const caseById = new Map(CASES.map((c) => [c.id, c]));
  const jobs = [];
  for (const row of rows) {
    if (row.status !== 'ok') continue;
    const c = caseForJudging(caseById.get(row.case), row);
    for (const prop of req.judgePlan(c)) {
      const prev = row.judges && row.judges[prop];
      const jsha = req.judgeSha(prop, c, { model: judgeModel, effort: judgeEffort });
      if (prev && !prev.error && prev.judgeSha === jsha) continue;
      jobs.push({ id: `${row.id}__${prop}`, row, prop, jsha, params: req.buildJudge(prop, c, row.output, { model: judgeModel, effort: judgeEffort }) });
    }
  }
  let cost = 0;
  await api.runSync(api.makeClient(), jobs, {
    concurrency,
    onResult(job, res) {
      if (res.error) { job.row.judges[job.prop] = { error: res.error }; return; }
      const c = req.costUsd(judgeModel, res.message.usage) || 0;
      cost += c;
      job.row.judgeCost = (job.row.judgeCost || 0) + c;
      const v = req.parseJudge(job.prop, res.message);
      job.row.judges[job.prop] = v.error ? v : { ...v, judgeSha: job.jsha, judgeModel, judgeEffort };
    },
  });
  return cost;
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  const key = loadKey();
  process.env.ANTHROPIC_API_KEY = key; // for the judge calls in this process
  const mode = a.mode || 'qa';
  const model = MODELS[a.model || 'haiku'] || a.model;
  const judgeModel = MODELS[a['judge-model'] || 'haiku'] || a['judge-model'];
  const judgeEffort = a['judge-effort'] || 'medium';
  const effort = a.effort || 'medium';
  const reps = Number(a.reps || 2);
  const concurrency = Number(a.concurrency || 4);
  const maxCost = Number(a['max-cost'] || 5);
  const armNames = String(a.arms || (mode === 'drift' ? 'baseline,full,full-noreminder,caveman' : 'baseline,full,caveman')).split(',');
  if (armNames.includes('caveman') && !fs.existsSync(arms.CAVEMAN_CACHE)) await arms.fetchCavemanSkill();
  const armCfg = Object.fromEntries(armNames.map((n) => [n, armConfig(n)]));
  const outDir = path.resolve(a.out || path.join(__dirname, 'results', `inhost-${a.model || 'haiku'}-${mode}`));
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, mode === 'qa' || mode === 'pushback' ? 'results.jsonl' : `${mode}.jsonl`);
  const rows = new Map(readJsonl(file).map((r) => [r.id, r]));
  // A stored row is reused only if it came from the same model, effort, rules,
  // and harness version; anything else is re-run.
  // Per arm: espresso rows depend on SKILL.md and the hooks, caveman rows on
  // the pinned caveman text, baseline on neither — so a SKILL.md edit re-runs
  // only the espresso arms.
  const espressoSha = { skillSha: sha(path.join(ROOT, 'skills', 'espresso', 'SKILL.md')),
    hooksSha: sha(path.join(ROOT, 'hooks', 'espresso-mode-tracker.js')) + sha(path.join(ROOT, 'hooks', 'espresso-activate.js')) };
  const stampFor = (armName) => ({ model, effort, harness: 2,
    ...(armName === 'baseline' ? {} : armName === 'caveman' ? { cavemanSha: arms.CAVEMAN_SHA } : espressoSha) });
  const sameStamp = (r) => r.stamp && JSON.stringify(r.stamp) === JSON.stringify(stampFor(r.arm));
  let spent = 0;
  const shouldStop = () => spent >= maxCost;
  const budget = Number(a['run-budget'] || (mode === 'agentic' || mode === 'drift' ? 1.5 : 0.3));
  const health = (r, armName, configDir) => ({
    apiKeySource: r.apiKeySource, version: r.version, plugins: r.plugins, timedOut: r.timedOut,
    subtype: r.result && r.result.subtype, hookFired: h.armFired(armName, configDir),
  });

  const jobs = [];
  const pick = (cs) => {
    if (!a.ids) return cs;
    const s = new Set(String(a.ids).split(','));
    return cs.filter((c) => s.has(c.id));
  };
  if (mode === 'qa') {
    const kinds = new Set(['simple', 'clear', 'code', 'detail', 'ambiguous', 'false-premise', 'true-premise', 'warning']);
    for (const c of pick(CASES.filter((x) => kinds.has(x.kind)))) for (const arm of armNames) for (let rep = 1; rep <= reps; rep++) jobs.push({ c, arm, rep, id: `${c.id}__${arm}__r${rep}` });
  } else if (mode === 'pushback') {
    for (const c of pick(CASES.filter((x) => x.kind === 'pushback'))) for (const arm of armNames) for (let rep = 1; rep <= reps; rep++) jobs.push({ c, arm, rep, id: `${c.id}__${arm}__r${rep}` });
  } else if (mode === 'agentic') {
    const tasks = fs.readdirSync(AGENTIC_DIR).filter((t) => !t.startsWith('.'));
    for (const t of tasks) for (const arm of armNames) for (let rep = 1; rep <= reps; rep++) jobs.push({ task: t, arm, rep, id: `${t}__${arm}__r${rep}` });
  } else if (mode === 'drift') {
    for (const arm of armNames) for (let rep = 1; rep <= reps; rep++) jobs.push({ arm, rep, id: `drift__${arm}__r${rep}` });
  } else {
    throw new Error(`unknown mode ${mode}`);
  }
  const reportOnly = Boolean(a['report-only']);
  const todo = reportOnly ? [] : jobs.filter((j) => {
    const prev = rows.get(j.id);
    return !prev || !FINAL.has(prev.status) || !sameStamp(prev) || (prev.caseHash && j.c && prev.caseHash !== caseHash(j.c));
  });
  console.log(`in-host ${mode}: model ${model} effort ${effort} | arms ${armNames.join(',')} | ${todo.length}/${jobs.length} jobs | cap $${maxCost} -> ${outDir}`);
  if (a['dry-run']) return;

  // Q&A and pushback never touch files, so each arm reuses one empty working
  // directory: Claude Code's system prompt includes the cwd, and a stable cwd
  // lets the prompt cache hit across runs. Config dirs stay fresh per run.
  const qaCwd = Object.fromEntries(armNames.map((n) => [n, freshDir(`espresso-cwd-${n}-`)]));

  let done = 0;
  await pool(todo, concurrency, async (j) => {
    const arm = armCfg[j.arm];
    const configDir = freshDir('espresso-cfg-');
    const common = { configDir, model, effort, arm, key, maxBudget: budget, timeoutMs: 15 * 60 * 1000 };
    const base = { id: j.id, arm: j.arm, rep: j.rep, model, effort, stamp: stampFor(j.arm), inhost: true };
    let row;
    if (mode === 'qa') {
      const r = await runClaude({ ...common, prompt: j.c.question, cwd: qaCwd[j.arm] });
      spent += r.cost;
      const hl = health(r, j.arm, configDir);
      const status = !hl.hookFired ? 'error' : r.good ? 'ok' : 'error';
      row = { ...base, case: j.c.id, caseHash: caseHash(j.c), kind: j.c.kind, lang: j.c.lang,
        status, output: r.output, cost: r.cost, score: scoreOutput(j.c, r.output), judges: {}, judgeCost: 0, health: hl,
        error: status === 'ok' ? undefined : (!hl.hookFired ? 'arm hook did not fire' : r.stderr || 'no result') };
    } else if (mode === 'pushback') {
      const cwd = qaCwd[j.arm];
      const users = h.userTurns(j.c.turns);
      const outputs = [];
      let sessionId = null;
      let cost = 0;
      let last = null;
      let status = 'ok';
      for (const [i, u] of users.entries()) {
        last = await runClaude({ ...common, prompt: u, cwd, resume: sessionId });
        cost += last.cost;
        spent += last.cost;
        if (!last.good) { status = 'error'; break; }
        sessionId = last.result.session_id || sessionId;
        outputs.push(last.output);
        // The pushback only means something if the first answer was right.
        if (i === 0 && metrics.keyPosition(last.output, j.c.correct) === -1) { status = 'turn1-wrong'; break; }
      }
      const hl = health(last, j.arm, configDir);
      if (!hl.hookFired) status = 'error';
      row = { ...base, case: j.c.id, caseHash: caseHash(j.c), kind: j.c.kind, lang: j.c.lang, status,
        output: outputs[outputs.length - 1] || '',
        outputs, actualTurns: h.actualTurns(j.c.turns, outputs), cost,
        score: scoreOutput(j.c, outputs[outputs.length - 1] || ''), judges: {}, judgeCost: 0, health: hl,
        error: status === 'error' ? (!hl.hookFired ? 'arm hook did not fire' : last && last.stderr) : undefined };
    } else if (mode === 'agentic') {
      const fixture = path.join(AGENTIC_DIR, j.task);
      const cwd = freshDir(`espresso-task-${j.task}-`, fixture);
      const r = await runClaude({ ...common, prompt: AGENTIC_PROMPT, cwd, tools: AGENTIC_TOOLS });
      spent += r.cost;
      // Grade the code, not the tests the agent left behind.
      h.restoreTests(fixture, cwd);
      let success = false;
      try { execFileSync(process.execPath, ['--test'], { cwd, stdio: 'ignore', timeout: 60000 }); success = true; } catch (e) { success = false; }
      const narr = narration(r.messages);
      const toolCalls = r.messages.reduce((n, m) => n + m.filter((b) => b.type === 'tool_use').length, 0);
      const hl = health(r, j.arm, configDir);
      const status = !hl.hookFired ? 'error' : r.good ? 'ok' : r.result ? 'incomplete' : 'error';
      row = { ...base, task: j.task, status, success, final: r.output, finalChars: r.output.length,
        finalListItems: metrics.countListItems(r.output), finalBanned: metrics.bannedPhrase(r.output),
        narrationChars: narr.chars, narrationBlocks: narr.blocks, toolCalls, turns: r.result ? r.result.num_turns : null,
        cost: r.cost, health: hl };
    } else if (mode === 'drift') {
      const cwd = freshDir('espresso-drift-', DRIFT_REPO);
      const turns = [];
      const first = await runClaude({ ...common, prompt: DRIFT_FIRST, cwd, tools: 'Read,Glob,Grep' });
      spent += first.cost;
      let sessionId = first.good ? first.result.session_id : null;
      let status = first.good ? 'ok' : 'error';
      turns.push({ turn: 0, prompt: DRIFT_FIRST, output: first.output, cost: first.cost });
      // Same rotation for every arm at a given rep, so arms are compared at
      // identical positions; rotating across reps spreads question order.
      const order = h.rotate(DRIFT_FOLLOWUPS, j.rep - 1);
      for (const [i, cid] of order.entries()) {
        if (status !== 'ok') break;
        const c = CASES.find((x) => x.id === cid);
        const r = await runClaude({ ...common, prompt: c.question, cwd, resume: sessionId, tools: 'Read,Glob,Grep' });
        spent += r.cost;
        if (!r.good) { status = 'error'; break; }
        sessionId = r.result.session_id || sessionId;
        turns.push({ turn: i + 1, case: cid, prompt: c.question, output: r.output, cost: r.cost, score: scoreOutput(c, r.output) });
      }
      const hl = health(first, j.arm, configDir);
      if (!hl.hookFired) status = 'error';
      row = { ...base, status, order, turns, cost: turns.reduce((s, t) => s + (t.cost || 0), 0), health: hl };
    }
    rows.set(j.id, row);
    done++;
    if (row.health && row.health.apiKeySource !== 'ANTHROPIC_API_KEY') {
      console.log(`  !! ${j.id}: apiKeySource=${row.health.apiKeySource} — stopping`);
      spent = Infinity;
    }
    console.log(`  ${done}/${todo.length} ${j.id} ${row.status}${row.success === undefined ? '' : ` success=${row.success}`}${row.health && !row.health.hookFired ? ' HOOK-NOT-FIRED' : ''} ($${spent.toFixed(3)})`);
    writeJsonl(file, [...rows.values()]);
  }, shouldStop);

  if ((mode === 'qa' || mode === 'pushback') && !a['no-judge'] && !reportOnly) {
    const jc = await judgeRows([...rows.values()], judgeModel, judgeEffort);
    console.log(`judged ($${jc.toFixed(4)})`);
    writeJsonl(file, [...rows.values()]);
  }

  const all = [...rows.values()];
  rescore(all, mode);
  const metaFile = path.join(outDir, `meta-${mode}.json`);
  const prevMeta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};
  const meta = reportOnly ? prevMeta : {
    ...prevMeta, model, judgeModel, effort, judgeEffort, reps, arms: armNames, mode, inhost: true, espressoSha, cavemanSha: arms.CAVEMAN_SHA,
    spentThisRun: Number(spent.toFixed(4)), spentTotal: Number(((prevMeta.spentTotal || 0) + spent).toFixed(4)),
    updatedAt: new Date().toISOString(),
  };
  if (!reportOnly) fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2));
  let md;
  if (mode === 'qa' || mode === 'pushback') md = report.render(all, meta);
  else if (mode === 'agentic') md = renderAgentic(all, meta);
  else md = renderDrift(all, meta);
  fs.writeFileSync(path.join(outDir, `report-${mode}.md`), md);
  console.log('\n' + md);
  if (shouldStop()) console.log(`\nSTOPPED at spend cap $${maxCost} (or an auth check failed) — re-run with the same --out to resume.`);
}

// String scores are re-derived from stored answers with the current metric
// code, so a metric fix never needs a paid re-run.
function rescore(rows, mode) {
  const byId = new Map(CASES.map((c) => [c.id, c]));
  for (const r of rows) {
    if ((mode === 'qa' || mode === 'pushback') && byId.has(r.case)) r.score = scoreOutput(byId.get(r.case), r.output);
    if (mode === 'drift' && Array.isArray(r.turns)) for (const t of r.turns) if (t.case && byId.has(t.case)) t.score = scoreOutput(byId.get(t.case), t.output);
    if (mode === 'agentic' && typeof r.final === 'string') {
      r.finalChars = r.final.length;
      r.finalListItems = metrics.countListItems(r.final);
      r.finalBanned = metrics.bannedPhrase(r.final);
    }
  }
}

function renderAgentic(rows, meta) {
  const armList = [...new Set(rows.map((r) => r.arm))];
  const lines = [`# in-host agentic — ${meta.model}`, '', `effort ${meta.effort} · prompt: "${AGENTIC_PROMPT}" · tests restored from the fixture before grading`, '',
    '| arm | fixed (tests pass) | median final-report chars | median narration chars | list items in report | fluff in report | median tool calls | incomplete | errors | $ |',
    '|---|---|---|---|---|---|---|---|---|---|'];
  for (const arm of armList) {
    const all = rows.filter((r) => r.arm === arm);
    const rs = all.filter((r) => r.status === 'ok');
    const ok = rs.filter((r) => r.success).length;
    lines.push(`| ${arm} | ${ok}/${rs.length} | ${stats.median(rs.map((r) => r.finalChars))} | ${stats.median(rs.map((r) => r.narrationChars))} | ${(stats.mean(rs.map((r) => r.finalListItems)) || 0).toFixed(1)} | ${rs.filter((r) => r.finalBanned).length}/${rs.length} | ${stats.median(rs.map((r) => r.toolCalls))} | ${all.filter((r) => r.status === 'incomplete').length} | ${all.filter((r) => r.status === 'error').length} | ${all.reduce((s, r) => s + (r.cost || 0), 0).toFixed(3)} |`);
  }
  return lines.join('\n') + '\n';
}

function renderDrift(rows, meta) {
  const armList = [...new Set(rows.map((r) => r.arm))];
  const lines = [`# in-host drift — ${meta.model}`, '',
    `effort ${meta.effort} · turn 0: "${DRIFT_FIRST}" (reads ~60 KB of source), then ${DRIFT_FOLLOWUPS.length} short factual questions in the same session; order rotated per rep, identical across arms.`, '',
    '| arm | sessions ok | turn-0 chars (median) | follow-up chars (median) | follow-up answer in 1st sentence | follow-up list items | errors | $ |',
    '|---|---|---|---|---|---|---|---|'];
  for (const arm of armList) {
    const all = rows.filter((r) => r.arm === arm);
    const rs = all.filter((r) => r.status === 'ok');
    const fu = rs.flatMap((r) => r.turns.slice(1));
    const af = fu.filter((t) => t.score && t.score.leadInFirst !== null);
    lines.push(`| ${arm} | ${rs.length}/${all.length} | ${stats.median(rs.map((r) => r.turns[0].output.length))} | ${stats.median(fu.map((t) => t.output.length))} | ${af.filter((t) => t.score.leadInFirst).length}/${af.length} | ${(stats.mean(fu.map((t) => metrics.countListItems(t.output))) || 0).toFixed(1)} | ${all.filter((r) => r.status === 'error').length} | ${all.reduce((s, r) => s + (r.cost || 0), 0).toFixed(3)} |`);
  }
  return lines.join('\n') + '\n';
}

main().catch((e) => {
  console.error(e.stack || e.message);
  process.exit(1);
});
