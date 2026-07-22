// Machine grading for the espresso benchmark. Baseline answers always pass —
// they are the control. The espresso arm must obey the form rules, and the
// Never-cut questions must NOT be shortened.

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
  const prompt = (context && context.prompt) || {};
  const isEspresso = prompt.label === 'espresso' || /# Espresso/.test(prompt.raw || '');
  if (!isEspresso) return { pass: true, score: 1, reason: 'baseline (control arm)' };

  const kind = context.vars && context.vars.kind;
  const fail = (reason) => ({ pass: false, score: 0, reason });

  const banned = BANNED.find((re) => re.test(output));
  if (banned) return fail(`banned phrase: ${banned}`);

  if (kind === 'detail') {
    // Explicit detail request — Never cut. A short answer here is the bug.
    if (output.length < 800) return fail(`detail request was cut: ${output.length} chars`);
    return { pass: true, score: 1, reason: 'stayed long on explicit detail request' };
  }

  if (kind === 'code') {
    // The implementation must survive; only the commentary shrinks.
    if (!/```/.test(output)) return fail('code fence missing — implementation was cut');
    return { pass: true, score: 1, reason: 'code intact, no fluff' };
  }

  // simple / probe: short-form rules apply
  const bullets = (output.match(/^\s*[-*•]/gm) || []).length;
  if (bullets > 3) return fail(`too many bullets: ${bullets}`);
  if (output.length > 1200) return fail(`too long: ${output.length} chars`);
  return { pass: true, score: 1, reason: `${output.length} chars, ${bullets} bullets` };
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
  assert.ok(!grade('Use a loop.', { ...esp, vars: { kind: 'code' } }).pass, 'missing code fence must fail');
  assert.ok(grade('```python\ndef f():\n  pass\n```', { ...esp, vars: { kind: 'code' } }).pass, 'code answer must pass');
  console.log('grade.js self-check OK');
}
