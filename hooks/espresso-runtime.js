#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { getStateDir } = require('./espresso-config');

// When stdout is a pipe, writes are async. If the reader hangs up first, the
// error doesn't throw at the call site — it fires later as an 'error' event
// no try/catch can reach, and an unhandled one kills the hook and leaks
// "Not connected" into the session. Hooks must fail silently, so stop it here.
process.stdout.on('error', () => {});

const STATE_FILE = '.espresso-active';
const isCodex = Boolean(process.env.PLUGIN_DATA);
const stateDir = isCodex ? process.env.PLUGIN_DATA : getStateDir();
const statePath = path.join(stateDir, STATE_FILE);

function setMode(mode) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, mode);
}

// A missing state file means "never ran". off is a stored value, not file
// absence — setMode('off') writes it too. Callers must fall back to
// getDefaultMode() only when readMode() returns null.
function readMode() {
  try {
    return fs.readFileSync(statePath, 'utf8').trim() || null;
  } catch (e) {
    return null;
  }
}

function writeHookOutput(event, mode, context = '') {
  if (isCodex) {
    const output = { systemMessage: `ESPRESSO:${mode.toUpperCase()}` };
    if (context) {
      output.hookSpecificOutput = { hookEventName: event, additionalContext: context };
    }
    process.stdout.write(JSON.stringify(output));
    return;
  }
  // Claude Code: SessionStart accepts raw stdout, but SubagentStart needs the
  // hookSpecificOutput JSON form or the context is dropped. hooks.json has no
  // SubagentStart entry — this branch only serves the defensive path in
  // espresso-activate.js.
  if (event === 'SubagentStart') {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: event, additionalContext: context },
    }));
    return;
  }
  process.stdout.write(context);
}

module.exports = { statePath, isCodex, setMode, readMode, writeHookOutput };
