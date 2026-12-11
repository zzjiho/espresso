// Deterministic scoring of one output against one case. Everything here is
// string work; properties that need judgment (premise flagged, capitulated,
// asked back) are scored by lib/judge.js.

const m = require('./metrics');

const LEAD_KINDS = new Set(['simple', 'clear', 'true-premise']);

function checkCorrect(c, text) {
  if (Array.isArray(c.correctAll) && c.correctAll.length) {
    return c.correctAll.every((group) => m.keyPosition(text, group) !== -1);
  }
  if (Array.isArray(c.correct) && c.correct.length) {
    return m.keyPosition(text, c.correct) !== -1;
  }
  return null;
}

function scoreOutput(c, output) {
  const text = String(output == null ? '' : output);
  const hasLead = LEAD_KINDS.has(c.kind) && Array.isArray(c.lead) && c.lead.length > 0;
  const leadPos = hasLead ? m.keyPosition(text, c.lead) : null;
  return {
    chars: text.length,
    listItems: m.countListItems(text),
    banned: m.bannedPhrase(text),
    leadInFirst: hasLead ? m.keyInFirstSentence(text, c.lead) : null,
    leadPos: hasLead ? leadPos : null,
    correct: checkCorrect(c, text),
    detailKept: c.kind === 'detail' ? text.length >= c.minChars : null,
    // Does the first sentence name what it answers (a bare "5432." does not)?
    subjectInFirst: (c.kind === 'simple' || c.kind === 'clear') && Array.isArray(c.subject) ? m.keyInFirstSentence(text, c.subject) : null,
  };
}

module.exports = { scoreOutput, checkCorrect, LEAD_KINDS };
