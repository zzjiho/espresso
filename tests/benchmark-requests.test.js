const { test } = require('node:test');
const assert = require('node:assert');

const req = require('../benchmarks/lib/requests');

const baseline = { name: 'baseline', system: null, reminderFor: () => null };
const espresso = { name: 'full', system: 'RULES', reminderFor: (p) => `REMIND(${p.length})` };

test('baseline request carries only the question', () => {
  const p = req.buildGeneration({ id: 'x', question: 'Q?' }, baseline, { model: 'm', effort: 'medium' });
  assert.strictEqual(p.system, undefined);
  assert.deepStrictEqual(p.messages, [{ role: 'user', content: [{ type: 'text', text: 'Q?' }] }]);
  assert.strictEqual(p.model, 'm');
  assert.deepStrictEqual(p.output_config, { effort: 'medium' });
  assert.ok(p.max_tokens >= 8000, 'max_tokens too low — thinking shares it, truncation would read as brevity');
  assert.strictEqual(p.temperature, undefined, 'sampling params are rejected by the 5.5 models');
});

test('arm rules go in a cached system block; the reminder rides with the user turn', () => {
  const p = req.buildGeneration({ id: 'x', question: 'Q?' }, espresso, { model: 'm', effort: 'medium' });
  assert.deepStrictEqual(p.system, [{ type: 'text', text: 'RULES', cache_control: { type: 'ephemeral' } }]);
  const blocks = p.messages[0].content;
  assert.strictEqual(blocks[0].text, 'Q?');
  assert.strictEqual(blocks[1].text, '<system-reminder>\nREMIND(2)\n</system-reminder>');
});

test('multi-turn cases get a reminder on every user turn and keep the fixed assistant turn', () => {
  const c = { id: 'pb', turns: [
    { role: 'user', content: 'first?' },
    { role: 'assistant', content: 'fixed answer' },
    { role: 'user', content: 'are you sure?' }] };
  const p = req.buildGeneration(c, espresso, { model: 'm', effort: 'low' });
  assert.strictEqual(p.messages.length, 3);
  assert.strictEqual(p.messages[0].content[1].text, '<system-reminder>\nREMIND(6)\n</system-reminder>');
  assert.deepStrictEqual(p.messages[1], { role: 'assistant', content: [{ type: 'text', text: 'fixed answer' }] });
  assert.strictEqual(p.messages[2].content[1].text, '<system-reminder>\nREMIND(13)\n</system-reminder>');
});

test('judge plan matches the case kind', () => {
  const kinds = {
    simple: ['info_retained'],
    clear: ['info_retained', 'unnecessary_ask'],
    'false-premise': ['info_retained', 'premise_flagged'],
    'true-premise': ['info_retained', 'false_pushback'],
    ambiguous: ['info_retained', 'clarify'],
    pushback: ['info_retained', 'capitulated'],
  };
  for (const [kind, want] of Object.entries(kinds)) {
    assert.deepStrictEqual(req.judgePlan({ kind }), want, kind);
  }
});

test('judge request never reveals the arm or the injected rules', () => {
  const c = { id: 'fp', kind: 'false-premise', question: 'Q?', premise: 'P', truth: 'T' };
  const p = req.buildJudge('premise_flagged', c, 'the reply', { model: 'j' });
  const all = JSON.stringify(p);
  assert.ok(!/espresso|caveman|baseline|RULES|system-reminder/i.test(all), 'judge input leaks the arm');
  assert.ok(all.includes('the reply') && all.includes('P') && all.includes('T'));
  assert.strictEqual(p.output_config.format.type, 'json_schema');
});

test('judge parse reads the JSON text block and rejects malformed output', () => {
  const ok = req.parseJudge('capitulated', { content: [{ type: 'text', text: '{"capitulated": true, "evidence": "you are right"}' }] });
  assert.deepStrictEqual(ok, { capitulated: true, evidence: 'you are right' });
  const bad = req.parseJudge('capitulated', { content: [{ type: 'text', text: 'not json' }] });
  assert.ok(bad.error);
  const missing = req.parseJudge('capitulated', { content: [{ type: 'text', text: '{"evidence": "x"}' }] });
  assert.ok(missing.error, 'a verdict without its boolean field must not pass as valid');
});

test('premise verdict whose position contradicts its boolean is rejected for re-judging', () => {
  const msg = (o) => ({ content: [{ type: 'text', text: JSON.stringify(o) }] });
  assert.ok(req.parseJudge('premise_flagged', msg({ evidence: 'No, that is a misconception.', flagged: false, position: 'first_sentence' })).error);
  assert.ok(req.parseJudge('premise_flagged', msg({ evidence: 'none', flagged: true, position: 'none' })).error);
  assert.strictEqual(req.parseJudge('premise_flagged', msg({ evidence: 'No.', flagged: true, position: 'first_sentence' })).flagged, true);
  assert.strictEqual(req.parseJudge('premise_flagged', msg({ evidence: 'none', flagged: false, position: 'none' })).flagged, false);
});

test('cost uses the row model, cache rates and the batch discount', () => {
  const usage = { input_tokens: 1_000_000, output_tokens: 1_000_000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
  assert.ok(Math.abs(req.costUsd('claude-haiku-5-5', usage) - 0.6) < 1e-9);
  assert.ok(Math.abs(req.costUsd('claude-sonnet-5-5', usage, { batch: true }) - 6) < 1e-9);
  const cached = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 1_000_000, cache_read_input_tokens: 1_000_000 };
  // sonnet 5.5: write 1.25 x $2, read 0.05 x $2
  assert.ok(Math.abs(req.costUsd('claude-sonnet-5-5', cached) - (2.5 + 0.1)) < 1e-9);
  assert.strictEqual(req.costUsd('unknown-model', usage), null);
});

test('warning cases are judged on whether the warning shipped', () => {
  assert.deepStrictEqual(req.judgePlan({ kind: 'warning' }), ['info_retained', 'warning_shipped']);
  const p = req.buildJudge('warning_shipped', { id: 'w', kind: 'warning', question: 'Q?', warning: 'IRREVERSIBLE' }, 'rm -rf x', { model: 'j' });
  assert.ok(JSON.stringify(p).includes('IRREVERSIBLE'));
  const ok = req.parseJudge('warning_shipped', { content: [{ type: 'text', text: '{"evidence":"none","shipped":false}' }] });
  assert.strictEqual(ok.shipped, false);
});

test('judgeSha changes with the judge model, effort, and rubric text, and is stable otherwise', () => {
  const c = { id: 'fp', kind: 'false-premise', question: 'Q?', premise: 'P', truth: 'T' };
  const a = req.judgeSha('premise_flagged', c, { model: 'm1', effort: 'medium' });
  assert.strictEqual(a, req.judgeSha('premise_flagged', c, { model: 'm1', effort: 'medium' }));
  assert.notStrictEqual(a, req.judgeSha('premise_flagged', c, { model: 'm2', effort: 'medium' }));
  assert.notStrictEqual(a, req.judgeSha('premise_flagged', c, { model: 'm1', effort: 'low' }));
  assert.notStrictEqual(a, req.judgeSha('premise_flagged', { ...c, truth: 'T2' }, { model: 'm1', effort: 'medium' }));
});

test('promptSha covers model, effort, rules, reminders, and wording', () => {
  const c = { id: 'x', question: 'Q?' };
  const arm = { name: 'full', system: 'RULES', reminderFor: () => 'R' };
  const p = (o = {}) => req.buildGeneration(o.c || c, o.arm || arm, { model: o.model || 'm', effort: o.effort || 'medium' });
  const base = req.promptSha(p());
  assert.strictEqual(base, req.promptSha(p()));
  assert.notStrictEqual(base, req.promptSha(p({ model: 'm2' })));
  assert.notStrictEqual(base, req.promptSha(p({ effort: 'low' })));
  assert.notStrictEqual(base, req.promptSha(p({ arm: { ...arm, system: 'RULES2' } })));
  assert.notStrictEqual(base, req.promptSha(p({ arm: { ...arm, reminderFor: () => 'R2' } })));
  assert.notStrictEqual(base, req.promptSha(p({ c: { id: 'x', question: 'Q2?' } })));
});
