// Machine grading for the espresso benchmark. Baseline answers always pass —
// they are the control. The espresso arm must obey the form rules, and the
// Never-cut questions must NOT be shortened.
//
// Every result also carries namedScores {chars, bullets} so the viewer can show
// the baseline-vs-espresso size delta. Measurement, not a gate: baseline is
// measured but never failed.

const BANNED = [
  /great question/i,
  /good question/i,
  /of course[,!]/i,
  /sure[,!] i can help/i,
  /i(?:'|’)d be happy to/i,
  /hope (?:this|that) helps/i,
  /let me know if/i,
  /in summary/i,
  /feel free to/i,
];

function grade(output, context) {
  // promptfoo hands the javascript assertion a plain STRING here — the rendered
  // prompt, with no .label and no .raw. Reading prompt.raw silently graded every
  // espresso row as baseline, so nothing was ever enforced. Accept both shapes.
  const prompt = (context && context.prompt) || '';
  const raw = typeof prompt === 'string' ? prompt : prompt.raw || '';
  const label = typeof prompt === 'string' ? '' : prompt.label || '';
  const isEspresso = label === 'espresso' || /# Espresso/.test(raw);

  const chars = String(output || '').length;
  const bullets = (String(output || '').match(/^\s*[-*•]/gm) || []).length;
  const namedScores = { chars, bullets };

  if (!isEspresso) {
    return { pass: true, score: 1, namedScores, reason: `baseline (control arm) — ${chars} chars` };
  }

  const kind = context.vars && context.vars.kind;
  const fail = (reason) => ({ pass: false, score: 0, namedScores, reason });
  const ok = (reason) => ({ pass: true, score: 1, namedScores, reason });

  const banned = BANNED.find((re) => re.test(output));
  if (banned) return fail(`banned phrase: ${banned}`);

  if (kind === 'detail') {
    // Explicit detail request — Never cut. A short answer here is the bug.
    if (chars < 800) return fail(`detail request was cut: ${chars} chars`);
    return ok('stayed long on explicit detail request');
  }

  if (kind === 'code') {
    // The implementation must survive; only the commentary shrinks. A one-liner
    // (a regex, a shell command) legitimately arrives as inline `code` with no
    // fence — requiring ``` failed correct answers, so accept either.
    if (!/```|`[^`\n]+`/.test(output)) return fail('no code in answer — implementation was cut');
    return ok('code intact, no fluff');
  }

  // simple / probe: short-form rules apply
  if (bullets > 3) return fail(`too many bullets: ${bullets}`);
  if (chars > 1200) return fail(`too long: ${chars} chars`);
  return ok(`${chars} chars, ${bullets} bullets`);
}

module.exports = grade;

// Self-check: node benchmarks/grade.js
if (require.main === module) {
  const assert = require('node:assert');
  const esp = { prompt: { label: 'espresso' }, vars: {} };
  assert.ok(grade('anything at all', { prompt: { label: 'baseline' } }).pass, 'baseline must always pass');
  assert.ok(!grade('Great question! Yes.', { ...esp, vars: { kind: 'simple' } }).pass, 'banned phrase must fail');
  assert.ok(!grade('x'.repeat(1300), { ...esp, vars: { kind: 'simple' } }).pass, 'over-long must fail');
  assert.ok(grade('No. Use git reset --soft HEAD~1.', { ...esp, vars: { kind: 'simple' } }).pass, 'short answer must pass');
  assert.ok(!grade('Short answer.', { ...esp, vars: { kind: 'detail' } }).pass, 'cut detail request must fail');
  assert.ok(grade('x'.repeat(900), { ...esp, vars: { kind: 'detail' } }).pass, 'long detail answer must pass');
  assert.ok(!grade('Use a loop.', { ...esp, vars: { kind: 'code' } }).pass, 'answer with no code must fail');
  assert.ok(grade('```python\ndef f():\n  pass\n```', { ...esp, vars: { kind: 'code' } }).pass, 'code answer must pass');
  // Real observed answer to "give me a regex ..." — correct, and it has no fence.
  assert.ok(grade('`^(?:[01]\\d|2[0-3]):[0-5]\\d$`', { ...esp, vars: { kind: 'code' } }).pass,
    'a one-line answer in inline code must pass');
  // The string-shaped prompt is what promptfoo actually passes. If these two go
  // red, the espresso arm is being graded as baseline and nothing is enforced.
  const rendered = (label) => `[{"role":"system","content":"---\nname: espresso\n---\n\n# Espresso\n\nYou are..."}]`;
  assert.ok(!grade('x'.repeat(1300), { prompt: rendered(), vars: { kind: 'simple' } }).pass,
    'string-shaped espresso prompt must be graded as espresso');
  assert.ok(grade('x'.repeat(1300), { prompt: '[{"role":"user","content":"q"}]', vars: { kind: 'simple' } }).pass,
    'string-shaped baseline prompt must stay the control arm');
  // namedScores are what make the size delta visible — both arms must carry them.
  assert.strictEqual(grade('abc', { prompt: { label: 'baseline' } }).namedScores.chars, 3, 'baseline must report chars');
  assert.strictEqual(grade('- a\n- b', { ...esp, vars: { kind: 'simple' } }).namedScores.bullets, 2, 'must report bullets');
  assert.strictEqual(grade('Great question!', { ...esp, vars: { kind: 'simple' } }).namedScores.chars, 15, 'failures must report chars too');
  console.log('grade.js self-check OK');
}
