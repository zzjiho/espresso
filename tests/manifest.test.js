const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const VERSION = '0.4.0';

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

test('claude plugin.json is valid', () => {
  const m = readJson('.claude-plugin/plugin.json');
  assert.strictEqual(m.name, 'espresso');
  assert.strictEqual(m.version, VERSION);
  assert.ok(m.description, 'missing description');
});

test('marketplace.json registers the plugin', () => {
  const m = readJson('.claude-plugin/marketplace.json');
  assert.strictEqual(m.name, 'espresso');
  assert.ok(Array.isArray(m.plugins), 'missing plugins array');
  assert.strictEqual(m.plugins[0].name, 'espresso');
  assert.strictEqual(m.plugins[0].source, './');
  // owner is required by the Claude Code marketplace schema — without it,
  // install fails with a parse error.
  assert.ok(m.owner && typeof m.owner === 'object', 'missing owner object');
  assert.ok(m.owner.name, 'missing owner.name');
});

test('LICENSE exists', () => {
  const body = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8');
  assert.ok(body.includes('MIT'), 'not MIT licensed');
});

test('codex plugin.json is valid and points only at skills (Codex cannot run hooks)', () => {
  const m = readJson('.codex-plugin/plugin.json');
  assert.strictEqual(m.name, 'espresso');
  assert.strictEqual(m.version, VERSION);
  assert.strictEqual(m.skills, './skills/');
  assert.strictEqual(m.hooks, undefined, 'Codex has no CLAUDE_PLUGIN_ROOT so hook commands would fail — the hooks key must be absent');
});

test('gemini-extension.json points at the context file', () => {
  const m = readJson('gemini-extension.json');
  assert.strictEqual(m.name, 'espresso');
  assert.strictEqual(m.version, VERSION);
  assert.strictEqual(m.contextFileName, 'AGENTS.md');
  assert.ok(fs.existsSync(path.join(ROOT, m.contextFileName)), 'missing AGENTS.md');
});

test('cursor rule has frontmatter and alwaysApply', () => {
  const body = fs.readFileSync(path.join(ROOT, '.cursor/rules/espresso.mdc'), 'utf8');
  assert.ok(body.startsWith('---'), 'missing frontmatter');
  assert.ok(body.includes('alwaysApply: true'), 'missing alwaysApply');
});

test('deployment copies carry all four levels and the off switch', () => {
  const files = ['AGENTS.md', '.cursor/rules/espresso.mdc', '.agents/rules/espresso.md'];
  for (const f of files) {
    const body = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const level of ['lite', 'full', 'ultra', 'ristretto']) {
      assert.ok(body.includes(level), `${f} missing ${level}`);
    }
    assert.ok(body.includes('stop espresso'), `${f} missing off switch phrase (stop espresso)`);
  }
});

// The test above only checks substrings, so a copy can lose a whole section
// and still pass. Cut out the Control / Never cut sections and compare their
// content across the three files — the Cursor file has its own frontmatter,
// so a byte-for-byte comparison is off the table.
function extractSection(body, heading) {
  const startMatch = body.match(new RegExp(`^## ${heading}\\s*\\n`, 'm'));
  if (!startMatch) return null;
  const rest = body.slice(startMatch.index + startMatch[0].length);
  const nextHeading = rest.match(/\n## /);
  return (nextHeading ? rest.slice(0, nextHeading.index) : rest).trim();
}

test('Control and Never cut sections match across the rule copies', () => {
  const files = ['AGENTS.md', '.agents/rules/espresso.md', '.cursor/rules/espresso.mdc'];
  const bodies = files.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8'));

  for (const heading of ['Control', 'Never cut']) {
    const sections = bodies.map((body, i) => {
      const s = extractSection(body, heading);
      assert.ok(s, `${files[i]} has no ## ${heading} section`);
      return s;
    });
    const [agents, agentsRules, cursor] = sections;
    assert.strictEqual(agentsRules, agents, `## ${heading} in .agents/rules/espresso.md differs from AGENTS.md`);
    assert.strictEqual(cursor, agents, `## ${heading} in .cursor/rules/espresso.mdc differs from the other copies — a clause may be missing`);
  }
});

test('all manifests share the same version', () => {
  const versions = [
    readJson('package.json').version,
    readJson('.claude-plugin/plugin.json').version,
    readJson('.codex-plugin/plugin.json').version,
    readJson('gemini-extension.json').version,
  ];
  assert.deepStrictEqual(versions, [VERSION, VERSION, VERSION, VERSION]);
});

// Slash commands must be registered as commands/*.md to show up in
// autocomplete — hook output goes to the model only, never to the user's screen.
test('commands/ registers the three slash commands', () => {
  for (const name of ['espresso', 'espresso-help', 'espresso-check']) {
    const p = path.join(ROOT, 'commands', `${name}.md`);
    assert.ok(fs.existsSync(p), `missing commands/${name}.md`);
    const body = fs.readFileSync(p, 'utf8');
    assert.ok(/^---\r?\n/.test(body), `${name}: missing frontmatter`);
    assert.ok(/^description:\s*\S/m.test(body), `${name}: missing description`);
  }
});

test('espresso command lists all four levels and defers the card to the hook', () => {
  const body = fs.readFileSync(path.join(ROOT, 'commands', 'espresso.md'), 'utf8');
  assert.ok(/^argument-hint:.*lite.*full.*ultra.*off/m.test(body), 'argument hint missing levels');
  // The card lives in the hook, which renders the `>` deterministically. A
  // second copy here invites the model to re-mark it — and mis-mark it.
  assert.ok(!/^\s*>?\s*\/espresso lite\s/m.test(body), 'command re-hardcodes the menu card');
  assert.ok(/hook context/.test(body), 'command does not point at the hook-rendered card');
});
