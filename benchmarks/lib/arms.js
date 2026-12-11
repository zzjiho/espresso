// Builds what each benchmark arm injects, from the same code that ships.
//
// espresso arms run the real hooks — espresso-activate.js for the session
// rules and espresso-mode-tracker.js for the per-prompt reminder — so the
// benchmark cannot drift from the plugin. Each arm gets its own temp
// CLAUDE_CONFIG_DIR: the hooks write a state file, and it must never land in
// the user's real ~/.claude.
//
// The caveman arm mirrors caveman's Claude Code hooks (JuliusBrussee/caveman,
// Apache-2.0): SessionStart injects a banner + its SKILL.md body + a switch
// line; UserPromptSubmit injects a one-paragraph reinforcement. We reproduce
// that text instead of running caveman's hook code. The one-time "STATUSLINE
// SETUP NEEDED" nudge its SessionStart adds on a fresh install is left out —
// it measures onboarding, not the style.

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const ESPRESSO_LEVELS = ['lite', 'full', 'ultra', 'ristretto'];
const ARMS = ['baseline', ...ESPRESSO_LEVELS, 'caveman'];

const CAVEMAN_SHA = 'c5fea1e0b4f1';
const CAVEMAN_CACHE = path.join(__dirname, '..', '.cache', `caveman-${CAVEMAN_SHA}-SKILL.md`);
const CAVEMAN_SWITCH = 'Switch: /caveman, /ultracave, /megacave. Off: "stop caveman" or "normal mode".';
const CAVEMAN_TAIL = ' Answer only what was asked: no unrequested background, lists, examples,' +
  ' walkthroughs, or follow-up offers; give code, steps, or warnings when the' +
  ' task needs them. Security warnings, irreversible actions, multi-step order:' +
  ' normal prose. Technical terms, code, commands, paths, and errors stay exact.';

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

function cavemanArm(skillText) {
  const body = skillText.replace(/^---[\s\S]*?---\s*/, '');
  const lines = body.split(/\r?\n/);
  const heading = lines.findIndex((l) => l.trim() === '# caveman');
  const thesis = (heading === -1 ? null : lines.slice(heading + 1).find((l) => l.trim()))
    || 'Respond terse like smart caveman. All technical substance stay. Only fluff die.';
  const system = `CAVEMAN MODE ACTIVE — mode: caveman\n\n${body.trimEnd()}\n\n${CAVEMAN_SWITCH}`;
  const reminder = `CAVEMAN MODE ACTIVE (caveman). ${thesis.trim()}${CAVEMAN_TAIL}`;
  return { name: 'caveman', system, reminderFor: () => reminder };
}

function loadCavemanSkill() {
  if (!fs.existsSync(CAVEMAN_CACHE)) {
    throw new Error(`caveman SKILL.md not cached — run: node benchmarks/run.js --fetch-caveman`);
  }
  return fs.readFileSync(CAVEMAN_CACHE, 'utf8');
}

async function fetchCavemanSkill() {
  const url = `https://raw.githubusercontent.com/JuliusBrussee/caveman/${CAVEMAN_SHA}/skills/caveman/SKILL.md`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`caveman fetch failed: ${res.status} ${url}`);
  fs.mkdirSync(path.dirname(CAVEMAN_CACHE), { recursive: true });
  fs.writeFileSync(CAVEMAN_CACHE, await res.text());
  return CAVEMAN_CACHE;
}

function buildArm(name, opts = {}) {
  if (name === 'baseline') return { name, system: null, reminderFor: () => null };
  if (ESPRESSO_LEVELS.includes(name)) return espressoArm(name);
  if (name === 'caveman') return cavemanArm(opts.cavemanSkill || loadCavemanSkill());
  throw new Error(`unknown arm: ${name} (known: ${ARMS.join(', ')})`);
}

module.exports = { ARMS, ESPRESSO_LEVELS, CAVEMAN_SHA, CAVEMAN_CACHE, buildArm, fetchCavemanSkill, loadCavemanSkill };
