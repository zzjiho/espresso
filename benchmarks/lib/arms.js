// Builds what each benchmark arm injects, from the same code that ships.
//
// espresso arms run the real hooks — espresso-activate.js for the session
// rules and espresso-mode-tracker.js for the per-prompt reminder — so the
// benchmark cannot drift from the plugin. Each arm gets its own temp
// CLAUDE_CONFIG_DIR: the hooks write a state file, and it must never land in
// the user's real ~/.claude.

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const ESPRESSO_LEVELS = ['lite', 'full', 'ultra', 'ristretto'];
const ARMS = ['baseline', ...ESPRESSO_LEVELS];

function runHook(script, input, env) {
  return execFileSync(process.execPath, [path.join(ROOT, 'hooks', script)], {
    input,
    // PLUGIN_DATA='' keeps the hooks on the Claude Code output path, not Codex.
    env: { ...process.env, PLUGIN_DATA: '', ...env },
    encoding: 'utf8',
    timeout: 10000,
  });
}

function espressoArm(level) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), `espresso-arm-${level}-`));
  const env = {
    CLAUDE_CONFIG_DIR: stateDir,
    ESPRESSO_DEFAULT_MODE: level,
    XDG_CONFIG_HOME: stateDir, // never read the user's persisted default
  };
  const system = runHook('espresso-activate.js', JSON.stringify({ source: 'startup' }), env);
  const cache = new Map();
  return {
    name: level,
    stateDir,
    system,
    reminderFor(prompt) {
      if (!cache.has(prompt)) {
        cache.set(prompt, runHook('espresso-mode-tracker.js', JSON.stringify({ prompt }), env) || null);
      }
      return cache.get(prompt);
    },
  };
}

function buildArm(name) {
  if (name === 'baseline') return { name, system: null, reminderFor: () => null };
  if (ESPRESSO_LEVELS.includes(name)) return espressoArm(name);
  throw new Error(`unknown arm: ${name} (known: ${ARMS.join(', ')})`);
}

module.exports = { ARMS, ESPRESSO_LEVELS, buildArm };
