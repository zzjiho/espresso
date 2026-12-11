#!/usr/bin/env node
// SessionStart: same text the API-level caveman arm puts in the system prompt.
// Writes a marker into CLAUDE_CONFIG_DIR so the harness can verify the hook
// actually ran — a missing SKILL.md cache must fail loudly, not run as baseline.
const fs = require('node:fs');
const path = require('node:path');
const { buildArm } = require('../../../lib/arms');

process.stdin.resume();
process.stdin.on('data', () => {});
process.stdin.on('end', () => {
  const text = buildArm('caveman').system; // throws if the cache is missing
  if (process.env.CLAUDE_CONFIG_DIR) {
    fs.writeFileSync(path.join(process.env.CLAUDE_CONFIG_DIR, '.caveman-mirror-active'), 'caveman');
  }
  process.stdout.write(text);
});
