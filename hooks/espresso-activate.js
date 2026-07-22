#!/usr/bin/env node
// The SubagentStart branch is never reached normally — hooks.json has no
// SubagentStart entry. It stays as a guard: if someone revives that entry,
// it keeps each subagent spawn from silently resetting the user's chosen
// level back to the default.

const { getDefaultMode, normalizeMode } = require('./espresso-config');
const { getInstructions } = require('./espresso-instructions');
const { readMode, setMode, writeHookOutput } = require('./espresso-runtime');

const event = process.argv[2] === 'SubagentStart' ? 'SubagentStart' : 'SessionStart';

// startup is a fresh session — drop the stored level, start from the default.
const RESTORE_SOURCES = ['resume', 'clear', 'compact'];

function restoredMode() {
  return normalizeMode(readMode()) || getDefaultMode();
}

let input = '';
let done = false;

function finish() {
  if (done) return;
  done = true;

  let source;
  try {
    // Strip the UTF-8 BOM some shells prepend when piping — it breaks JSON.parse.
    source = JSON.parse(input.replace(/^\uFEFF/, '')).source;
  } catch (e) {
    // Unreadable input counts as unknown source — falls back to the default.
  }

  let mode;
  if (event === 'SubagentStart') {
    // Read only — writing the state file would clobber the user's chosen level.
    mode = restoredMode();
  } else {
    mode = RESTORE_SOURCES.includes(source) ? restoredMode() : getDefaultMode();
    // State file is best-effort; a failure must not block the hook.
    try { setMode(mode); } catch (e) {}
  }

  if (mode === 'off') {
    // EPIPE from a closed stdout must not surface as a hook failure.
    try { writeHookOutput(event, 'off', ''); } catch (e) {}
    process.exit(0);
  }

  try {
    writeHookOutput(event, mode, getInstructions(mode));
  } catch (e) {} // EPIPE — same as above
}

// finish() writes the multi-KB SKILL body to stdout — against a backed-up
// pipe that write stays async, and process.exit() won't wait for it, so the
// rules could be truncated mid-stream. On the abnormal paths (timeout, stdin
// error) we therefore only unref stdin instead of force-exiting, letting the
// process end on its own once the write has drained.
function detachStdin() {
  if (typeof process.stdin.unref === 'function') process.stdin.unref();
}

process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', finish);
process.stdin.on('error', () => { detachStdin(); finish(); });
setTimeout(() => { detachStdin(); finish(); }, 1000).unref();
