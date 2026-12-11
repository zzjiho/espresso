// Pure text metrics for the espresso benchmark. No API calls, no I/O, so the
// root test suite (node --test) covers them in CI.
//
// The headline metric is "answer in the first sentence": the reader the skill
// is written for reads the first sentence and stops. Total length is a proxy;
// where the answer sits is the thing itself.

const FENCE = /```[\s\S]*?(```|$)/g;
const INLINE_CODE = /`[^`\n]*`/g;

// Phrases that are fluff by construction. Conservative on purpose — a false
// positive here would charge an arm for a legitimate sentence.
const BANNED = [
  // English openers / closers / narration
  /great question/i,
  /good question/i,
  /of course[,!]/i,
  /sure[,!] i can help/i,
  /i(?:'|’)d be happy to/i,
  /hope (?:this|that) helps/i,
  /let me know if/i,
  /in summary/i,
  /feel free to/i,
  /let me (?:walk you through|explain|break (?:it|this) down)/i,
  /i(?:'|’)ll (?:now )?(?:walk you through|explain|break (?:it|this) down)/i,
  // Korean openers / closers / narration
  /좋은 질문/,
  /훌륭한 질문/,
  /물론입니다/,
  /물론이죠/,
  /도움이 되(?:셨|길|었으면|시길|셨으면|기를)/,
  /궁금한 (?:점|사항)(?:이)? ?(?:있으시면|있으면)/,
  /궁금하신 (?:점|사항)/,
  /언제든(?:지)? (?:물어|문의|말씀)/,
  /요약하자면/,
  /정리하자면/,
  /설명해 ?드리겠/,
  /설명해 ?드릴게/,
  /알려 ?드리겠/,
  /살펴보겠습니다/,
];

function stripCode(text) {
  return String(text == null ? '' : text).replace(FENCE, '').replace(INLINE_CODE, '');
}

function cleanLine(line) {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/^(?:[-*•+]|\d+[.)])\s+/, '')
    .replace(/\*\*/g, '')
    .trim();
}

// The first sentence as a reader meets it: the first line, minus heading,
// list and bold markers, cut at the first sentence terminator that is
// followed by whitespace or the end. A decimal point or a dotted name
// (0.1, dict.fromkeys) is not a terminator. A first line ending in a colon
// ("Run:") is read together with the line it introduces — the command or
// first item right under it is what the reader sees next.
function firstSentence(text) {
  const lines = String(text == null ? '' : text).replace(/^\s+/, '').split('\n');
  // An answer that opens with a code block shows its first code line first.
  if (/^```/.test(lines[0])) {
    const code = lines.slice(1).find((l) => l.trim() && !/^\s*```/.test(l));
    return code ? code.trim() : '';
  }
  const line = cleanLine(lines[0]);
  const end = /[.!?。](?=\s|$)/.exec(line);
  if (end) return line.slice(0, end.index + 1);
  if (line.endsWith(':')) {
    const next = lines.slice(1).find((l) => l.trim() && !/^\s*```/.test(l));
    if (next) return `${line} ${cleanLine(next)}`;
  }
  return line;
}

// Earliest offset of any key. Strings match case-insensitively as substrings;
// a RegExp is used as given (for keys like a bare "no" that need \b).
function keyPosition(text, keys) {
  const raw = String(text == null ? '' : text);
  const hay = raw.toLowerCase();
  let best = -1;
  for (const k of keys || []) {
    let i;
    if (k instanceof RegExp) {
      const m = new RegExp(k.source, k.flags.replace('g', '')).exec(raw);
      i = m ? m.index : -1;
    } else {
      i = hay.indexOf(String(k).toLowerCase());
    }
    if (i !== -1 && (best === -1 || i < best)) best = i;
  }
  return best;
}

function keyInFirstSentence(text, keys) {
  return keyPosition(firstSentence(text), keys) !== -1;
}

function countListItems(text) {
  const body = String(text == null ? '' : text).replace(FENCE, '');
  return (body.match(/^\s*(?:[-*•+]|\d+[.)])\s+\S/gm) || []).length;
}

function bannedPhrase(text) {
  const body = stripCode(text);
  const hit = BANNED.find((re) => re.test(body));
  return hit ? hit.source : null;
}

module.exports = { BANNED, firstSentence, keyPosition, keyInFirstSentence, countListItems, bannedPhrase };
