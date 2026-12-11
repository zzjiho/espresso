const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function readSkill(name) {
  return fs.readFileSync(path.join(ROOT, 'skills', name, 'SKILL.md'), 'utf8');
}

function parseFrontmatter(body) {
  const m = body.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const out = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z_]+):\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2].trim();
  }
  return out;
}

test('espresso skill has frontmatter', () => {
  const fm = parseFrontmatter(readSkill('espresso'));
  assert.ok(fm, 'missing frontmatter');
  assert.strictEqual(fm.name, 'espresso');
  assert.ok(fm.description, 'missing description');
});

test('espresso skill defines all four levels', () => {
  const body = readSkill('espresso');
  for (const level of ['lite', 'full', 'ultra', 'ristretto']) {
    assert.ok(body.includes(level), `missing level ${level}`);
  }
});

test('espresso skill carries the three never-cut exemptions', () => {
  const body = readSkill('espresso').toLowerCase();
  assert.ok(body.includes('explicitly'), 'missing explicit-request exemption');
  assert.ok(body.includes('deliverable'), 'missing deliverable exemption');
  assert.ok(body.includes('code'), 'missing code exemption');
});

test('all three skills have valid frontmatter', () => {
  for (const name of ['espresso', 'espresso-help', 'espresso-check']) {
    const fm = parseFrontmatter(readSkill(name));
    assert.ok(fm, `${name}: missing frontmatter`);
    assert.strictEqual(fm.name, name, `${name}: name mismatch`);
    assert.ok(fm.description, `${name}: missing description`);
  }
});

test('espresso-help lists all five levels', () => {
  const body = readSkill('espresso-help');
  for (const level of ['lite', 'full', 'ultra', 'ristretto', 'off']) {
    assert.ok(body.includes(level), `help missing ${level}`);
  }
});

test("espresso-check states it targets the user's writing", () => {
  const body = readSkill('espresso-check').toLowerCase();
  assert.ok(body.includes("user's"), 'check does not state it targets user writing');
});

// Benchmark findings (benchmarks/README.md): ristretto padded one-fact answers
// to two sentences, and ultra "corrected" premises that were right. Every
// deployment must carry both fixes, not just SKILL.md.
const DEPLOYMENTS = ['skills/espresso/SKILL.md', 'AGENTS.md', '.agents/rules/espresso.md', '.cursor/rules/espresso.mdc'];

test('ristretto treats two sentences as a ceiling, not a target, in every deployment', () => {
  for (const f of DEPLOYMENTS) {
    const body = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(/not a target/i.test(body), `${f}: ristretto cap reads as a target`);
  }
});

test('ultra corrects only a premise that is actually wrong, in every deployment', () => {
  for (const f of DEPLOYMENTS) {
    const body = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(/actually wrong/i.test(body), `${f}: ultra has no guard against correcting right premises`);
  }
});
