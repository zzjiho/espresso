#!/usr/bin/env node
const { getDefaultMode, isDeactivationCommand, normalizeMode, writeDefaultMode } = require('./espresso-config');
const { readMode, setMode, writeHookOutput } = require('./espresso-runtime');

// Condensed from the Levels table in SKILL.md — SKILL.md wins if they diverge.
const LEVEL_HINTS = {
  off: 'stop',
  lite: 'strip the fluff, answer short',
  full: 'lite + ask which one when ambiguous (default)',
  ultra: 'full + call out a premise first, only if it is actually wrong',
  ristretto: 'ultra + usually one sentence, never more than two, no lists',
};

// Menu order — least to most aggressive, `off` last. MODES is the parsing
// order and starts with `off`, which reads wrong in a card.
const CARD_ORDER = ['lite', 'full', 'ultra', 'ristretto', 'off'];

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
          : 'usage: /espresso default lite|full|ultra|ristretto|off';
        writeHookOutput('UserPromptSubmit', readMode() || getDefaultMode(), message);
        return;
      }

      if (arg === '') {
        const current = readMode() || getDefaultMode();
        const header = current === 'off' ? 'ESPRESSO OFF' : `ESPRESSO ACTIVE — level: ${current}`;
        // The card is rendered here, marker and all, so the model only has to
        // copy it. Asking the model to place the `>` itself gets it wrong.
        const menu = CARD_ORDER.map((m) => {
          const mark = m === current ? '>' : ' ';
          return `${mark} /espresso ${m.padEnd(11)}${LEVEL_HINTS[m]}`;
        }).join('\n');
        const card = [
          'espresso — cut the fluff',
          '',
          menu,
          '  /espresso default <level>   persist across sessions',
          '',
          '  also off: "stop espresso" / "normal mode"',
        ].join('\n');
        writeHookOutput('UserPromptSubmit', current,
          `${header}\n\nPrint the card below verbatim in a code fence — do not re-place the \`>\`:\n\n${card}`);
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
    //
    // The Never-cut carve-out has to ride along. Without it this line repeats
    // every turn while SKILL.md is stated once, so it wins on contest: the
    // benchmark caught it truncating an explicit "explain in detail" request
    // to 718 chars. Keep the exception in the same sentence as the cap.
    //
    // The wording rotates: an identical line on every turn teaches the model
    // the turn scaffold, and a stop-glitch then replays it as a phantom
    // "user + hook" turn at the end of an answer. Each variant must contain
    // `level: <mode>` (tests key on it) and the carve-out.
    const current = normalizeMode(readMode()) || getDefaultMode();
    if (current !== 'off') {
      const carveOut = 'but if the user asked for detail, a walkthrough, or a written deliverable, give it in full';
      // ristretto's cap is stricter than the generic one — saying "three
      // bullets max" under a no-lists level would contradict the skill.
      const cap = current === 'ristretto'
        ? 'Usually one sentence, never more than two (a ceiling, not a target); no lists'
        : 'Conclusion first, three bullets max, no padding';
      const reminders = [
        `ESPRESSO ACTIVE — level: ${current} (${LEVEL_HINTS[current]}). ${cap} — ${carveOut}.`,
        `espresso on, level: ${current} (${LEVEL_HINTS[current]}). First sentence answers; cut openers, closers, and padding — ${carveOut}.`,
        `Reminder — espresso level: ${current} (${LEVEL_HINTS[current]}). Keep it to the answer, ${carveOut}.`,
      ];
      writeHookOutput('UserPromptSubmit', current, reminders[prompt.length % reminders.length]);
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
