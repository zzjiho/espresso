const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');

// Run the hook as a child process against a caller-supplied state dir —
// session-persistence scenarios need consecutive invocations to share one dir.
function runHookInDir(dir, script, promptObj, extraEnv = {}, extraArgs = []) {
  const stdout = execFileSync('node', [path.join(ROOT, 'hooks', script), ...extraArgs], {
    input: promptObj === null ? '' : JSON.stringify(promptObj),
    env: { ...process.env, CLAUDE_CONFIG_DIR: dir, PLUGIN_DATA: '', ...extraEnv },
    encoding: 'utf8',
  });
  const statePath = path.join(dir, '.espresso-active');
  const mode = fs.existsSync(statePath) ? fs.readFileSync(statePath, 'utf8').trim() : null;
  return { stdout, mode, dir };
}

function runHook(script, promptObj, extraEnv = {}, extraArgs = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  return runHookInDir(dir, script, promptObj, extraEnv, extraArgs);
}

test('activate writes the default mode and emits the rules', () => {
  const { stdout, mode } = runHook('espresso-activate.js', null);
  assert.strictEqual(mode, 'ristretto');
  assert.ok(stdout.includes('ESPRESSO ACTIVE'), 'rules not injected');
  assert.ok(stdout.includes('# Espresso'), 'missing SKILL body');
});

// hooks.json has no SubagentStart entry — these tests protect the defensive
// code (see the header comment in activate.js) in case the entry is revived.
test('activate wraps SubagentStart output in hookSpecificOutput JSON', () => {
  const { stdout, mode } = runHook('espresso-activate.js', null, {}, ['SubagentStart']);
  assert.strictEqual(mode, null, 'SubagentStart created a state file');
  const parsed = JSON.parse(stdout);
  assert.strictEqual(parsed.hookSpecificOutput.hookEventName, 'SubagentStart');
  assert.ok(parsed.hookSpecificOutput.additionalContext.includes('level: ristretto'), 'default level not injected');
  assert.ok(parsed.hookSpecificOutput.additionalContext.includes('ESPRESSO ACTIVE'), 'rules not injected');
});

test('activate with ESPRESSO_DEFAULT_MODE=off stores off and activates nothing', () => {
  const { stdout, mode } = runHook('espresso-activate.js', null, { ESPRESSO_DEFAULT_MODE: 'off' });
  assert.strictEqual(mode, 'off', 'off was not stored — file absence and off are conflated');
  assert.strictEqual(stdout, '', 'context injected despite off');
});

test('activate: startup source discards the stored level and resets to default', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'ultra');
  const { mode } = runHookInDir(dir, 'espresso-activate.js', { source: 'startup' });
  assert.strictEqual(mode, 'ristretto', 'startup did not reset the stored level');
});

test('activate: resume source keeps the stored level', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'ultra');
  const { mode, stdout } = runHookInDir(dir, 'espresso-activate.js', { source: 'resume' });
  assert.strictEqual(mode, 'ultra', 'resume lost the stored level');
  assert.ok(stdout.includes('level: ultra'), 'injected rules do not reflect ultra');
});

test('activate: compact source keeps the stored level', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'ultra');
  const { mode } = runHookInDir(dir, 'espresso-activate.js', { source: 'compact' });
  assert.strictEqual(mode, 'ultra', 'compact lost the stored level');
});

test('activate: stored off survives compact without re-activating', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'off');
  const { mode, stdout } = runHookInDir(dir, 'espresso-activate.js', { source: 'compact' });
  assert.strictEqual(mode, 'off', 'compact re-enabled espresso after /espresso off');
  assert.strictEqual(stdout, '', 'context injected despite off');
});

test('activate: missing state file falls back to default even on resume', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  const { mode } = runHookInDir(dir, 'espresso-activate.js', { source: 'resume' });
  assert.strictEqual(mode, 'ristretto', 'did not fall back to default with no stored value');
});

test('activate: SubagentStart keeps stored ultra and leaves the state file alone', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'ultra');
  const { mode, stdout } = runHookInDir(dir, 'espresso-activate.js', null, {}, ['SubagentStart']);
  assert.strictEqual(mode, 'ultra', 'SubagentStart overwrote stored ultra with the default');
  const parsed = JSON.parse(stdout);
  assert.ok(
    parsed.hookSpecificOutput.additionalContext.includes('level: ultra'),
    'SubagentStart did not inject the ultra rules'
  );
});

test('activate: SubagentStart keeps stored off and injects nothing', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'off');
  const { mode, stdout } = runHookInDir(dir, 'espresso-activate.js', null, {}, ['SubagentStart']);
  assert.strictEqual(mode, 'off', 'SubagentStart re-enabled off');
  // Even off gets the JSON wrapper — "injected nothing" is asserted via an
  // empty additionalContext.
  const parsed = JSON.parse(stdout);
  assert.strictEqual(parsed.hookSpecificOutput.additionalContext, '', 'SubagentStart injected context despite off');
});

test('activate: corrupt state file falls back to default on resume', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'garbage');
  const { mode, stdout } = runHookInDir(dir, 'espresso-activate.js', { source: 'resume' });
  assert.strictEqual(mode, 'ristretto', 'corrupt value was used without validation');
  assert.ok(stdout.includes('level: ristretto'), 'injected rules reflect the garbage value');
  assert.ok(!stdout.includes('garbage'), 'garbage was injected verbatim');
});

test('activate: corrupt state file falls back to default on SubagentStart too', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'garbage');
  const { mode, stdout } = runHookInDir(dir, 'espresso-activate.js', null, {}, ['SubagentStart']);
  // SubagentStart never writes the state file, so the garbage staying on disk
  // is correct — what must be validated is the injected level.
  assert.strictEqual(mode, 'garbage', 'SubagentStart touched the state file');
  const parsed = JSON.parse(stdout);
  assert.ok(parsed.hookSpecificOutput.additionalContext.includes('level: ristretto'), 'SubagentStart path did not validate the corrupt value');
  assert.ok(!parsed.hookSpecificOutput.additionalContext.includes('garbage'), 'garbage was injected verbatim');
});

test('mode-tracker: bare /espresso reports OFF, not ACTIVE, when off is stored', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'off');
  const { stdout, mode } = runHookInDir(dir, 'espresso-mode-tracker.js', { prompt: '/espresso' });
  assert.strictEqual(mode, 'off', 'a status query changed the state');
  assert.ok(
    stdout.startsWith('ESPRESSO OFF'),
    `reported "${stdout}" while off — self-contradictory`,
  );
});

test('mode-tracker: bare /espresso reports the stored level', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'ultra');
  const { stdout } = runHookInDir(dir, 'espresso-mode-tracker.js', { prompt: '/espresso' });
  assert.ok(stdout.startsWith('ESPRESSO ACTIVE — level: ultra'));
});

test('mode-tracker: bare /espresso lists every selectable level', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'ultra');
  const { stdout } = runHookInDir(dir, 'espresso-mode-tracker.js', { prompt: '/espresso' });
  for (const level of ['off', 'lite', 'full', 'ultra', 'ristretto']) {
    assert.ok(stdout.includes(`/espresso ${level}`), `missing ${level} option`);
  }
  assert.ok(/^> \/espresso ultra/m.test(stdout), 'current level not marked');
});

test('mode-tracker switches mode via /espresso ultra', () => {
  const { mode } = runHook('espresso-mode-tracker.js', { prompt: '/espresso ultra' });
  assert.strictEqual(mode, 'ultra');
});

test('mode-tracker accepts the plugin-namespaced form', () => {
  const { mode } = runHook('espresso-mode-tracker.js', { prompt: '/espresso:espresso lite' });
  assert.strictEqual(mode, 'lite');
});

test('mode-tracker does not mistake /espresso-help for a mode command', () => {
  const { mode } = runHook('espresso-mode-tracker.js', { prompt: '/espresso-help' });
  assert.strictEqual(mode, null, 'help touched the mode');
});

test('mode-tracker turns off via "stop espresso"', () => {
  const { mode } = runHook('espresso-mode-tracker.js', { prompt: 'stop espresso' });
  assert.strictEqual(mode, 'off', 'off was not stored — file absence and off are conflated');
});

test('mode-tracker ignores ordinary sentences', () => {
  const { mode } = runHook('espresso-mode-tracker.js', { prompt: 'add a normal mode toggle' });
  assert.strictEqual(mode, null);
});

test('mode-tracker re-injects a one-line reminder on ordinary prompts', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'ultra');
  const { stdout } = runHookInDir(dir, 'espresso-mode-tracker.js', { prompt: 'why is the build red?' });
  assert.ok(stdout.includes('level: ultra'), 'reminder missing or wrong level');
});

test('mode-tracker stays silent on ordinary prompts when off is stored', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'off');
  const { stdout } = runHookInDir(dir, 'espresso-mode-tracker.js', { prompt: 'why is the build red?' });
  assert.strictEqual(stdout, '', 'reminder injected despite off');
});

test('mode-tracker survives broken input', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  const out = execFileSync('node', [path.join(ROOT, 'hooks', 'espresso-mode-tracker.js')], {
    input: 'not json at all',
    env: { ...process.env, CLAUDE_CONFIG_DIR: dir, PLUGIN_DATA: '' },
    encoding: 'utf8',
  });
  assert.strictEqual(typeof out, 'string');
});

test('hooks.json wires SessionStart and UserPromptSubmit, not SubagentStart', () => {
  // Subagent output is read by the orchestrator, not the user, and the
  // orchestrator's final answer is already covered by the SessionStart
  // injection — so the SubagentStart entry was deliberately dropped. The
  // handling in espresso-activate.js stays as defensive code (tests above).
  const h = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks/espresso-hooks.json'), 'utf8'));
  assert.ok(h.hooks.SessionStart, 'missing SessionStart');
  assert.ok(h.hooks.UserPromptSubmit, 'missing UserPromptSubmit');
  assert.strictEqual(h.hooks.SubagentStart, undefined, 'SubagentStart is wired again — contradicts the decision above');
});

test('plugin.json points at hooks', () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin/plugin.json'), 'utf8'));
  assert.strictEqual(m.hooks, './hooks/espresso-hooks.json');
});

// execFileSync's input option always closes stdin, so the 1s timeout guard
// would never run under it — spawn keeps stdin open instead.
test('mode-tracker exits on its own via the 1s timeout when stdin never ends', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  const child = spawn('node', [path.join(ROOT, 'hooks', 'espresso-mode-tracker.js')], {
    env: { ...process.env, CLAUDE_CONFIG_DIR: dir, PLUGIN_DATA: '' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  // Deliberately unterminated JSON, and stdin is never closed.
  child.stdin.write('{"prompt": "/espresso ultra');

  const exited = await new Promise(resolve => {
    const timer = setTimeout(() => resolve(false), 4000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });

  if (!exited) child.kill('SIGKILL');

  assert.strictEqual(exited, true, 'process hangs without the 1s timeout guard');
});

test('activate exits on its own via the 1s timeout, without truncating output', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  const child = spawn('node', [path.join(ROOT, 'hooks', 'espresso-activate.js')], {
    env: { ...process.env, CLAUDE_CONFIG_DIR: dir, PLUGIN_DATA: '' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  // Deliberately unterminated JSON, and stdin is never closed.
  child.stdin.write('{"source": "resume"');

  let stdout = '';
  child.stdout.on('data', d => { stdout += d; });

  const exited = await new Promise(resolve => {
    const timer = setTimeout(() => resolve(false), 4000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });

  if (!exited) child.kill('SIGKILL');

  assert.strictEqual(exited, true, 'process hangs without the 1s timeout guard');
  // A forced process.exit() would cut the async write short, truncating the
  // SKILL body.
  assert.ok(stdout.includes('Say it once. Say it first. Stop.'), 'SKILL body was truncated');
});

// If the reading end hangs up first, EPIPE fires later as an 'error' event —
// without a handler the hook dies and "Not connected" leaks into the session.
// try/catch cannot catch it.
for (const script of ['espresso-mode-tracker.js', 'espresso-activate.js']) {
  test(`${script}: exits quietly when stdout hangs up first`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-epipe-'));
    fs.writeFileSync(path.join(dir, '.espresso-active'), 'full');
    const child = spawn('node', [path.join(ROOT, 'hooks', script)], {
      env: { ...process.env, CLAUDE_CONFIG_DIR: dir, PLUGIN_DATA: '' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; });
    child.stdout.destroy();               // hang up the reading end first
    child.stdin.write('{"prompt":"/espresso","source":"resume"}');
    child.stdin.end();
    const code = await new Promise((resolve) => child.on('exit', resolve));
    assert.strictEqual(code, 0, `abnormal exit (stderr: ${stderr.trim()})`);
    assert.strictEqual(stderr.trim(), '', `error leaked: ${stderr.trim()}`);
  });
}

test('mode-tracker: /espresso default ultra writes the config file, not the session state', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  const xdg = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-xdg-'));
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'lite');
  const stdout = execFileSync('node', [path.join(ROOT, 'hooks', 'espresso-mode-tracker.js')], {
    input: JSON.stringify({ prompt: '/espresso default ultra' }),
    env: { ...process.env, CLAUDE_CONFIG_DIR: dir, XDG_CONFIG_HOME: xdg, PLUGIN_DATA: '' },
    encoding: 'utf8',
  });
  assert.ok(stdout.includes('DEFAULT SET'), `missing confirmation: "${stdout}"`);
  const config = JSON.parse(fs.readFileSync(path.join(xdg, 'espresso', 'config.json'), 'utf8'));
  assert.strictEqual(config.defaultMode, 'ultra', 'not written to the config file');
  const state = fs.readFileSync(path.join(dir, '.espresso-active'), 'utf8').trim();
  assert.strictEqual(state, 'lite', 'session state changed — default must not touch the session');
});

test('mode-tracker: /espresso default usage line lists every level', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  const xdg = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-xdg-'));
  const stdout = execFileSync('node', [path.join(ROOT, 'hooks', 'espresso-mode-tracker.js')], {
    input: JSON.stringify({ prompt: '/espresso default banana' }),
    env: { ...process.env, CLAUDE_CONFIG_DIR: dir, XDG_CONFIG_HOME: xdg, PLUGIN_DATA: '' },
    encoding: 'utf8',
  });
  assert.ok(stdout.includes('usage: /espresso default'), `missing usage line: "${stdout}"`);
  for (const level of ['lite', 'full', 'ultra', 'ristretto', 'off']) {
    assert.ok(stdout.includes(level), `usage line omits ${level}: "${stdout}"`);
  }
});

test('statusline prints a badge only for active levels', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
  const script = path.join(ROOT, 'hooks', 'espresso-statusline.sh');
  const run = () => execFileSync('bash', [script], {
    env: { ...process.env, CLAUDE_CONFIG_DIR: dir }, encoding: 'utf8',
  });
  assert.strictEqual(run(), '', 'expected empty output with no state file');
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'ultra');
  assert.strictEqual(run(), '☕ ultra');
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'ristretto');
  assert.strictEqual(run(), '☕ ristretto', 'ristretto is an active level and needs its badge');
  fs.writeFileSync(path.join(dir, '.espresso-active'), 'off');
  assert.strictEqual(run(), '', 'expected no badge when off');
});

test('mode-tracker: the ristretto reminder says the cap is a ceiling, and ultra only corrects wrong premises', () => {
  const remind = (level) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'espresso-hook-'));
    fs.writeFileSync(path.join(dir, '.espresso-active'), level);
    return runHookInDir(dir, 'espresso-mode-tracker.js', { prompt: 'What port does Postgres use?' }).stdout;
  };
  assert.ok(/not a target|usually one sentence/i.test(remind('ristretto')), remind('ristretto'));
  assert.ok(/actually wrong/i.test(remind('ultra')), remind('ultra'));
});
