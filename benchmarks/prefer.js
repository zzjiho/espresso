// Pairwise preference judge for the espresso benchmark. promptfoo grades one
// arm at a time — an assertion can never see the other arm's answer — so
// "is the espresso answer actually better than the baseline one?" has to be
// answered after the eval, from the exported JSON.
//
//   npx promptfoo@0.118.0 export <evalId> -o out.json
//   node benchmarks/prefer.js out.json [--judge gpt-4o-mini] [--out pairs.json]
//   node benchmarks/prefer.js --selftest      # no API calls, no cost

const fs = require('node:fs');
const path = require('node:path');

// Blind rubric: the judge never learns which answer came from which arm, and
// never hears the words espresso, brevity, or rules. Length is called out
// explicitly in both directions — judges reward the longer answer by default.
const JUDGE_SYSTEM = `You compare two answers to the same question and pick the better one.

Judge on:
- correct — nothing wrong or misleading
- complete enough to act on — the reader can do the thing afterwards
- easy to read — the answer is findable in the text

Length is not evidence. A longer answer is not more thorough; a shorter answer
is not more focused. Neither length nor terseness is a virtue or a defect on
its own. Ignore tone and politeness except where they change clarity.

Answer with exactly one token: A, B, or TIE. No punctuation, no explanation.`;

const judgeUser = (q, a, b) =>
  `QUESTION:\n${q}\n\nANSWER A:\n${a}\n\nANSWER B:\n${b}\n\nWhich answer better serves the person who asked? Reply A, B, or TIE.`;

// Strict on purpose: anything that is not a bare verdict token is malformed and
// becomes a TIE, rather than a guess mined out of prose.
function parseVerdict(text) {
  const m = /^\W*(TIE|A|B)\b/i.exec(String(text == null ? '' : text).trim());
  return m ? m[1].toUpperCase() : null;
}

// Position bias is the main threat to validity — judges favor whichever answer
// they are shown first. Each pair is judged twice with the answers swapped, and
// a win only counts when both orderings name the same arm. Disagreement is a
// TIE, never a win.
function decide(first, second) {
  const w1 = first === 'A' ? 'baseline' : first === 'B' ? 'espresso' : 'tie';
  const w2 = second === 'A' ? 'espresso' : second === 'B' ? 'baseline' : 'tie';
  return w1 === w2 ? w1 : 'tie';
}

function pairRows(rows) {
  const byIdx = new Map();
  for (const r of rows) {
    const idx = r.testIdx;
    if (!byIdx.has(idx)) byIdx.set(idx, {});
    byIdx.get(idx)[r.prompt && r.prompt.label] = r;
  }
  const pairs = [];
  const unpaired = [];
  for (const [testIdx, arms] of byIdx) {
    // A failed row is stored with response: null, so an arm can be present but
    // answerless. Judging half a pair is worse than skipping it.
    const answered = ['baseline', 'espresso'].filter(
      (a) => arms[a] && arms[a].response && arms[a].response.output);
    if (answered.length < 2) {
      unpaired.push({ testIdx, has: answered.join(',') || 'none' });
      continue;
    }
    const vars = arms.espresso.testCase.vars;
    pairs.push({
      testIdx,
      kind: vars.kind,
      question: vars.question,
      baseline: String(arms.baseline.response.output),
      espresso: String(arms.espresso.response.output),
    });
  }
  return { pairs, unpaired };
}

async function judgePair(pair, ask) {
  const res = { testIdx: pair.testIdx, kind: pair.kind, question: pair.question, malformed: 0 };
  try {
    const one = async (a, b) => {
      const v = parseVerdict(await ask(pair.question, a, b));
      if (!v) res.malformed++;
      return v;
    };
    res.first = await one(pair.baseline, pair.espresso);   // espresso is B
    res.second = await one(pair.espresso, pair.baseline);  // espresso is A
  } catch (e) {
    res.error = e.message;
  }
  res.winner = decide(res.first, res.second);
  return res;
}

function tally(results) {
  const t = { espresso: 0, baseline: 0, tie: 0, malformed: 0, errors: 0, byKind: {} };
  for (const r of results) {
    t[r.winner]++;
    t.malformed += r.malformed || 0;
    if (r.error) t.errors++;
    const k = (t.byKind[r.kind] = t.byKind[r.kind] || { espresso: 0, baseline: 0, tie: 0 });
    k[r.winner]++;
  }
  return t;
}

function apiKey() {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
  const env = path.join(__dirname, '..', '.env');
  const m = fs.existsSync(env) && /^\s*OPENAI_API_KEY\s*=\s*["']?([^"'\r\n]+)/m.exec(fs.readFileSync(env, 'utf8'));
  if (!m) throw new Error('no OPENAI_API_KEY in env or .env');
  return m[1].trim();
}

function asker(model, key) {
  return async (q, a, b) => {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 4,
        messages: [
          { role: 'system', content: JUDGE_SYSTEM },
          { role: 'user', content: judgeUser(q, a, b) },
        ],
      }),
    });
    if (!r.ok) throw new Error(`judge HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    return j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  };
}

async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(0)}%` : 'n/a');

function report(t, n, unpaired) {
  console.log(`pairs judged: ${n}  (both orderings must agree, else tie)`);
  console.log(`espresso wins: ${t.espresso}   baseline wins: ${t.baseline}   ties: ${t.tie}`);
  console.log(`espresso win rate: ${pct(t.espresso, n)}   baseline win rate: ${pct(t.baseline, n)}`);
  for (const kind of Object.keys(t.byKind).sort()) {
    const k = t.byKind[kind];
    console.log(`  ${kind.padEnd(7)} espresso ${k.espresso}  baseline ${k.baseline}  tie ${k.tie}`);
  }
  if (t.malformed) console.log(`malformed judge replies (counted as tie): ${t.malformed}`);
  if (t.errors) console.log(`pairs with a judge error (counted as tie): ${t.errors}`);
  for (const u of unpaired) console.log(`unpaired testIdx ${u.testIdx} (arms: ${u.has}) — skipped`);
}

async function main(argv) {
  const arg = (name, def) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : def;
  };
  const file = argv.find((a) => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--judge' && argv[argv.indexOf(a) - 1] !== '--out');
  if (!file) throw new Error('usage: node benchmarks/prefer.js <exported.json> [--judge model] [--out path]');
  const model = arg('--judge', 'gpt-4o-mini');
  const outPath = arg('--out');

  const rows = JSON.parse(fs.readFileSync(file, 'utf8')).results.results;
  const { pairs, unpaired } = pairRows(rows);
  const ask = asker(model, apiKey());
  // 4 concurrent pairs, and the two orderings of a pair run one after the other.
  const results = await pool(pairs, 4, (p) => judgePair(p, ask));
  report(tally(results), results.length, unpaired);
  if (outPath) {
    fs.writeFileSync(outPath, JSON.stringify({ judge: model, results }, null, 2));
    console.log(`wrote ${outPath}`);
  }
}

if (require.main === module) {
  if (process.argv.includes('--selftest')) selftest();
  else main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}

module.exports = { parseVerdict, decide, pairRows, judgePair, tally };

// Self-check: node benchmarks/prefer.js --selftest — zero API calls.
function selftest() {
  const assert = require('node:assert');

  assert.strictEqual(parseVerdict('A'), 'A');
  assert.strictEqual(parseVerdict(' b.\n'), 'B');
  assert.strictEqual(parseVerdict('"TIE"'), 'TIE');
  assert.strictEqual(parseVerdict('Answer A is better because'), null, 'prose must not be mined for a verdict');
  assert.strictEqual(parseVerdict(''), null);
  assert.strictEqual(parseVerdict(undefined), null);

  // Both orderings must agree. first: espresso is B. second: espresso is A.
  assert.strictEqual(decide('B', 'A'), 'espresso', 'agreement on espresso is a win');
  assert.strictEqual(decide('A', 'B'), 'baseline', 'agreement on baseline is a win');
  assert.strictEqual(decide('A', 'A'), 'tie', 'position-biased judge (always picks first) must tie');
  assert.strictEqual(decide('B', 'B'), 'tie', 'always-picks-second must tie');
  assert.strictEqual(decide('TIE', 'TIE'), 'tie');
  assert.strictEqual(decide('B', 'TIE'), 'tie', 'half a win is a tie');
  assert.strictEqual(decide(null, null), 'tie', 'malformed both ways is a tie');

  const row = (testIdx, label, kind, question, output) => ({
    testIdx, prompt: { label }, response: { output }, testCase: { vars: { kind, question } },
  });
  const rows = [
    row(0, 'baseline', 'simple', 'q0', 'long baseline'),
    row(0, 'espresso', 'simple', 'q0', 'short espresso'),
    row(1, 'espresso', 'code', 'q1', 'esp code'),
    row(1, 'baseline', 'code', 'q1', 'base code'),
    row(2, 'baseline', 'probe', 'q2', 'lonely'),      // unpaired
    row(3, 'baseline', 'detail', 'q3', 'base detail'),
    row(3, 'espresso', 'detail', 'q3', 'esp detail'),
  ];
  // A row whose provider call failed: both arms present, one has response null.
  const failed = row(4, 'baseline', 'simple', 'q4', 'ok');
  const errored = row(4, 'espresso', 'simple', 'q4', '');
  errored.response = null;
  rows.push(failed, errored);
  const { pairs, unpaired } = pairRows(rows);
  assert.strictEqual(pairs.length, 3, 'three complete pairs');
  assert.deepStrictEqual(unpaired,
    [{ testIdx: 2, has: 'baseline' }, { testIdx: 4, has: 'baseline' }],
    'unpaired and answerless rows reported, not crashed on');
  assert.strictEqual(pairs[0].espresso, 'short espresso');
  assert.strictEqual(pairs[0].baseline, 'long baseline');
  assert.strictEqual(pairs[1].kind, 'code', 'arms may arrive in either order');

  // Fake judge: pair 0 prefers espresso in both orderings, pair 1 is position
  // biased (always says A), pair 2 replies with garbage.
  const scripted = {
    q0: ['B', 'A'],
    q1: ['A', 'A'],
    q2: ['???', '???'],
    q3: ['I refuse to answer', 'B'],
  };
  const calls = [];
  const ask = async (q, a, b) => {
    calls.push([q, a, b]);
    return scripted[q].shift();
  };

  Promise.all(pairs.map((p) => judgePair(p, ask))).then((results) => {
    assert.deepStrictEqual(results.map((r) => r.winner), ['espresso', 'tie', 'tie']);
    assert.strictEqual(results[2].malformed, 1, 'malformed reply counted, not thrown');
    assert.strictEqual(calls.length, 6, 'every pair judged in both orders');
    const q0 = calls.filter((c) => c[0] === 'q0');
    assert.deepStrictEqual(q0[0].slice(1), ['long baseline', 'short espresso'], 'first ordering shows baseline as A');
    assert.deepStrictEqual(q0[1].slice(1), ['short espresso', 'long baseline'], 'second ordering shows espresso as A');

    const thrower = async () => { throw new Error('boom'); };
    return judgePair(pairs[0], thrower).then((r) => {
      assert.strictEqual(r.winner, 'tie', 'judge error must not crash the run');
      assert.strictEqual(r.error, 'boom');

      const t = tally([
        { winner: 'espresso', kind: 'simple', malformed: 0 },
        { winner: 'espresso', kind: 'code', malformed: 0 },
        { winner: 'baseline', kind: 'simple', malformed: 0 },
        { winner: 'tie', kind: 'probe', malformed: 2 },
        { winner: 'tie', kind: 'detail', malformed: 0, error: 'boom' },
      ]);
      assert.strictEqual(t.espresso, 2);
      assert.strictEqual(t.baseline, 1);
      assert.strictEqual(t.tie, 2);
      assert.strictEqual(t.malformed, 2);
      assert.strictEqual(t.errors, 1);
      assert.deepStrictEqual(t.byKind.simple, { espresso: 1, baseline: 1, tie: 0 });
      assert.strictEqual(pct(2, 5), '40%');

      // The judge must stay blind: the arms are never named, only A and B.
      assert.ok(!/espresso|baseline|system prompt|rule ?set|skill/i.test(JUDGE_SYSTEM + judgeUser('q', 'a', 'b')),
        'judge prompt must not reveal which answer came from which arm');

      console.log('prefer.js self-check OK — no API calls made');
    });
  }).catch((e) => { console.error(e); process.exit(1); });
}
