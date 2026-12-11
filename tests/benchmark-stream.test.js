const { test } = require('node:test');
const assert = require('node:assert');

const { narration } = require('../benchmarks/lib/stream');

const text = (t) => ({ type: 'text', text: t });
const tool = () => ({ type: 'tool_use', id: 'x', name: 'Read', input: {} });

test('narration counts text that accompanies tool calls, not the final report', () => {
  const messages = [
    [text("I'll look at the tests first."), tool()],
    [tool()],
    [text('Found it: off-by-one.'), tool()],
    [text('Fixed `<=` to `<`. Tests pass.')],
  ];
  assert.deepStrictEqual(narration(messages), { chars: 'I\'ll look at the tests first.'.length + 'Found it: off-by-one.'.length, blocks: 2 });
});

test('a lone final message has no narration', () => {
  assert.deepStrictEqual(narration([[text('Port 5432.')]]), { chars: 0, blocks: 0 });
});

test('text in an earlier message without a tool call still counts as narration', () => {
  assert.deepStrictEqual(narration([[text('Thinking out loud.')], [text('Done.')]]), { chars: 18, blocks: 1 });
});

test('whitespace-only text blocks are ignored', () => {
  assert.deepStrictEqual(narration([[text('   '), tool()], [text('Done.')]]), { chars: 0, blocks: 0 });
});
