// Pure and filesystem helpers for benchmarks/inhost.js, kept here so the root
// test suite can cover them without launching Claude Code.

const fs = require('node:fs');
const path = require('node:path');

const ESPRESSO_LEVEL = { lite: 'lite', full: 'full', ultra: 'ultra', ristretto: 'ristretto', 'full-noreminder': 'full' };

// Follow-up order for rep r: rotated so a question's position is not fixed.
function rotate(list, k) {
  const n = list.length;
  const s = ((k % n) + n) % n;
  return [...list.slice(s), ...list.slice(0, s)];
}

function userTurns(scripted) {
  return scripted.filter((t) => t.role === 'user').map((t) => t.content);
}

// The conversation as it actually ran: scripted user turns, the model's real
// replies in between. The last reply (the one being graded) is left out.
function actualTurns(scripted, outputs) {
  const users = userTurns(scripted);
  const turns = [];
  users.forEach((u, i) => {
    turns.push({ role: 'user', content: u });
    if (i < users.length - 1) turns.push({ role: 'assistant', content: outputs[i] });
  });
  return turns;
}

// Did the arm's SessionStart hook run in this config dir, and only that arm's?
function armFired(arm, configDir) {
  const read = (f) => {
    try { return fs.readFileSync(path.join(configDir, f), 'utf8').trim(); } catch (e) { return null; }
  };
  const espresso = read('.espresso-active');
  const caveman = read('.caveman-mirror-active');
  if (arm === 'baseline') return espresso === null && caveman === null;
  if (arm === 'caveman') return caveman === 'caveman' && espresso === null;
  if (ESPRESSO_LEVEL[arm]) return espresso === ESPRESSO_LEVEL[arm] && caveman === null;
  return false;
}

// Put the fixture's test folder back exactly, so an agent that weakened or
// deleted tests cannot pass by doing so.
function restoreTests(fixtureDir, workDir) {
  const dst = path.join(workDir, 'test');
  fs.rmSync(dst, { recursive: true, force: true });
  fs.cpSync(path.join(fixtureDir, 'test'), dst, { recursive: true });
}

module.exports = { rotate, userTurns, actualTurns, armFired, restoreTests };
