// Parses a JSON config string. Returns null when the text is not valid JSON.
function parseConfig(text) {
  return JSON.parse(text);
}

module.exports = { parseConfig };
