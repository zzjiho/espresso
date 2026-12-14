const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Must be set before require — the modules resolve the state dir at load time.
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-'));
process.env.CLAUDE_CONFIG_DIR = TMP;

const config = require('../hooks/espresso-config');
const runtime = require('../hooks/espresso-runtime');
const instructions = require('../hooks/espresso-instructions');

test('normalizeMode passes only valid levels', () => {
  assert.strictEqual(config.normalizeMode('lite'), 'lite');
  assert.strictEqual(config.normalizeMode('  ULTRA '), 'ultra');
  assert.strictEqual(config.normalizeMode('off'), 'off');
  assert.strictEqual(config.normalizeMode('ristretto'), 'ristretto');
  assert.strictEqual(config.normalizeMode('turbo'), null);
  assert.strictEqual(config.normalizeMode(''), null);
  assert.strictEqual(config.normalizeMode(undefined), null);
});

test('isDeactivationCommand matches only the exact phrase', () => {
  assert.strictEqual(config.isDeactivationCommand('stop espresso'), true);
  assert.strictEqual(config.isDeactivationCommand('  Stop Espresso.  '), true);
  assert.strictEqual(config.isDeactivationCommand('normal mode'), true);
  assert.strictEqual(config.isDeactivationCommand('add a normal mode toggle'), false);
  assert.strictEqual(config.isDeactivationCommand(''), false);
});

test('getDefaultMode follows the env var, falling back to ristretto', () => {
  delete process.env.ESPRESSO_DEFAULT_MODE;
  assert.strictEqual(config.getDefaultMode(), 'ristretto');
  process.env.ESPRESSO_DEFAULT_MODE = 'ultra';
  assert.strictEqual(config.getDefaultMode(), 'ultra');
  process.env.ESPRESSO_DEFAULT_MODE = 'nonsense';
  assert.strictEqual(config.getDefaultMode(), 'ristretto');
  delete process.env.ESPRESSO_DEFAULT_MODE;
});

test('mode write/read round-trips, and off is stored rather than deleted', () => {
  runtime.setMode('ultra');
  assert.strictEqual(runtime.readMode(), 'ultra');
  runtime.setMode('off');
  assert.strictEqual(runtime.readMode(), 'off', 'off was deleted instead of stored');
  runtime.setMode('lite');
  assert.strictEqual(runtime.readMode(), 'lite');
});

test('state file lives inside CLAUDE_CONFIG_DIR', () => {
  assert.strictEqual(runtime.statePath, path.join(TMP, '.espresso-active'));
});

test('getInstructions carries the level and SKILL body, minus frontmatter', () => {
  const out = instructions.getInstructions('lite');
  assert.ok(out.includes('level: lite'), 'missing active level');
  assert.ok(out.includes('# Espresso'), 'missing SKILL body');
  assert.ok(!out.startsWith('---'), 'frontmatter left in');
});

test('writeDefaultMode/getDefaultMode round-trip through the config file', () => {
  const xdg = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-xdg-'));
  process.env.XDG_CONFIG_HOME = xdg;
  delete process.env.ESPRESSO_DEFAULT_MODE;

  assert.strictEqual(config.getDefaultMode(), 'ristretto');
  assert.strictEqual(config.writeDefaultMode('ultra'), 'ultra');
  assert.strictEqual(config.getDefaultMode(), 'ultra');
  assert.strictEqual(config.writeDefaultMode('banana'), null);
  assert.strictEqual(config.getDefaultMode(), 'ultra');

  process.env.ESPRESSO_DEFAULT_MODE = 'lite';
  assert.strictEqual(config.getDefaultMode(), 'lite');
  delete process.env.ESPRESSO_DEFAULT_MODE;
  delete process.env.XDG_CONFIG_HOME;
});
