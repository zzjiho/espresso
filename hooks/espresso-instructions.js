#!/usr/bin/env node
// Sends the whole body instead of slicing it per level — regex filtering
// silently swallows rules the moment the format shifts. Add it when tokens
// actually become a problem.

const fs = require('fs');
const path = require('path');

const SKILL_PATH = path.join(__dirname, '..', 'skills', 'espresso', 'SKILL.md');

function getInstructions(mode) {
  let body;
  try {
    body = fs.readFileSync(SKILL_PATH, 'utf8');
  } catch (e) {
    return '';
  }
  const withoutFrontmatter = body.replace(/^---[\s\S]*?---\s*/, '');
  return `ESPRESSO ACTIVE — level: ${mode}\n\n${withoutFrontmatter}`;
}

module.exports = { getInstructions };
