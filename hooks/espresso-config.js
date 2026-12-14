#!/usr/bin/env node
// Default mode resolution order:
//   1. ESPRESSO_DEFAULT_MODE env var
//   2. defaultMode in the config file ($XDG_CONFIG_HOME/espresso/config.json,
//      falling back to ~/.config/espresso/config.json — written by
//      `/espresso default <level>`)
//   3. 'ristretto'

const fs = require('fs');
const path = require('path');
const os = require('os');

const DEFAULT_MODE = 'ristretto';
const MODES = ['off', 'lite', 'full', 'ultra', 'ristretto'];

function normalizeMode(mode) {
  if (typeof mode !== 'string') return null;
  const normalized = mode.trim().toLowerCase();
  return MODES.includes(normalized) ? normalized : null;
}

// "stop espresso" / "normal mode" deactivate only as the whole message.
// A substring match would kill espresso on ordinary requests like
// "add a normal mode toggle". Allow only surrounding whitespace and
// trailing punctuation.
function isDeactivationCommand(text) {
  const t = String(text || '').trim().toLowerCase().replace(/[.!?\s]+$/, '');
  return t === 'stop espresso' || t === 'normal mode';
}

function getStateDir() {
  // CLAUDE_CONFIG_DIR overrides ~/.claude — same rule Claude Code uses.
  return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
}

function getConfigPath() {
  const base = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(base, 'espresso', 'config.json');
}

// Fails silently — called from hooks.
function writeDefaultMode(mode) {
  const normalized = normalizeMode(mode);
  if (!normalized) return null;
  try {
    const configPath = getConfigPath();
    fs.mkdirSync(path.dirname(configPath), { recursive: true });
    let config = {};
    try {
      config = JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, ''));
      if (!config || typeof config !== 'object' || Array.isArray(config)) config = {};
    } catch (e) {}
    config.defaultMode = normalized;
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    return normalized;
  } catch (e) {
    return null;
  }
}

function getDefaultMode() {
  const env = normalizeMode(process.env.ESPRESSO_DEFAULT_MODE);
  if (env) return env;
  try {
    const config = JSON.parse(
      fs.readFileSync(getConfigPath(), 'utf8').replace(/^\uFEFF/, ''),
    );
    const stored = normalizeMode(config.defaultMode);
    if (stored) return stored;
  } catch (e) {}
  return DEFAULT_MODE;
}

module.exports = {
  DEFAULT_MODE,
  MODES,
  normalizeMode,
  isDeactivationCommand,
  getStateDir,
  getConfigPath,
  writeDefaultMode,
  getDefaultMode,
};
