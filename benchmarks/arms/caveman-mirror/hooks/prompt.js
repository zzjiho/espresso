#!/usr/bin/env node
// UserPromptSubmit: caveman's per-turn reinforcement, in the same JSON form
// caveman's own hook uses.
const { buildArm } = require('../../../lib/arms');

process.stdin.resume();
process.stdin.on('data', () => {});
process.stdin.on('end', () => {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: buildArm('caveman').reminderFor('') },
  }));
});
