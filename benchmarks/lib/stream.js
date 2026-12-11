// Helpers for Claude Code's stream-json output.

// Text the user reads while the agent works: every text block in a message
// that also calls a tool, plus text in any message before the last. The last
// message, when it calls no tool, is the final report and is measured on its
// own.
function narration(messages) {
  let chars = 0;
  let blocks = 0;
  messages.forEach((m, i) => {
    const last = i === messages.length - 1;
    const callsTool = m.some((b) => b.type === 'tool_use');
    if (last && !callsTool) return;
    for (const b of m) {
      if (b.type === 'text' && b.text.trim()) {
        chars += b.text.trim().length;
        blocks++;
      }
    }
  });
  return { chars, blocks };
}

module.exports = { narration };
