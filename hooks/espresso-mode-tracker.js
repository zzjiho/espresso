#!/usr/bin/env node
const { MODES, getDefaultMode, isDeactivationCommand, normalizeMode, writeDefaultMode } = require('./espresso-config');
const { readMode, setMode, writeHookOutput } = require('./espresso-runtime');

// Condensed from the Levels table in SKILL.md — SKILL.md wins if they diverge.
const LEVEL_HINTS = {
  off: 'stop',
  lite: 'strip the fluff, answer short',
  full: 'lite + ask which one when ambiguous (default)',
  ultra: 'full + call out a wrong premise first',
};

let input = '';
let done = false;

function finish() {
  if (done) return;
  done = true;
  try {
    // Strip the UTF-8 BOM some shells prepend when piping — it breaks JSON.parse.
    const data = JSON.parse(input.replace(/^\uFEFF/, ''));
    const prompt = (data.prompt || '').trim().toLowerCase();

    // A mode command needs whitespace or end-of-string after `/espresso` or
    // `/espresso:espresso` — `/espresso-help` has a `-` next, so it never matches.
    if (/^[/@$]espresso(:espresso)?(\s|$)/.test(prompt)) {
      const parts = prompt.split(/\s+/);
      const arg = parts[1] || '';

      // Writes only the persistent default — the session's level stays untouched.
      if (arg === 'default') {
        const saved = writeDefaultMode(parts[2]);
        const message = saved
          ? `ESPRESSO DEFAULT SET — new sessions start in ${saved}`
          : 'usage: /espresso default lite|full|ultra|off';
        writeHookOutput('UserPromptSubmit', readMode() || getDefaultMode(), message);
        return;
      }

      if (arg === '') {
        const current = readMode() || getDefaultMode();
        const header = current === 'off' ? 'ESPRESSO OFF' : `ESPRESSO ACTIVE — level: ${current}`;
        const menu = MODES.map((m) => {
          const mark = m === current ? '>' : ' ';
          return `${mark} /espresso ${m.padEnd(5)} ${LEVEL_HINTS[m]}`;
        }).join('\n');
        const footer = '  /espresso default <level>  persist across sessions';
        writeHookOutput('UserPromptSubmit', current, `${header}\n\n${menu}\n${footer}`);
        return;
      }

      const mode = normalizeMode(arg);
      if (mode === 'off') {
        setMode('off');
        writeHookOutput('UserPromptSubmit', 'off', 'ESPRESSO OFF');
        return;
      }
      if (mode) {
        setMode(mode);
        writeHookOutput('UserPromptSubmit', mode, `ESPRESSO LEVEL CHANGED — ${mode}`);
        return;
      }
      // Unknown arguments fall through to the deactivation check below.
    }

    if (isDeactivationCommand(prompt)) {
      setMode('off');
      writeHookOutput('UserPromptSubmit', 'off', 'ESPRESSO OFF');
      return;
    }

    // One-line reinjection on every ordinary prompt — the SessionStart rules
    // dilute as the context grows and the model drifts back to padding.
    const current = normalizeMode(readMode()) || getDefaultMode();
    if (current !== 'off') {
      writeHookOutput('UserPromptSubmit', current,
        `ESPRESSO ACTIVE — level: ${current} (${LEVEL_HINTS[current]}). Conclusion first, three bullets max, no padding.`);
    }
  } catch (e) {
    // Silent fail — a hook must never block the session.
  }
}

process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', finish);

// Never hang the session. On Windows the hook runs through a PowerShell
// wrapper that can swallow stdin 'end', freezing the session. After 1s,
// process whatever arrived and exit. unref() keeps the timer from delaying
// the normal path.
process.stdin.on('error', () => { finish(); process.exit(0); });
setTimeout(() => { finish(); process.exit(0); }, 1000).unref();
