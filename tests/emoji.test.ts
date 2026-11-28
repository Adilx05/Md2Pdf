import assert from 'node:assert/strict';
import test from 'node:test';
import type { ContentText, Style } from 'pdfmake/interfaces';
import { createDocumentDefinition } from '../src/engine/convert.ts';
import { splitTextWithEmoji } from '../src/engine/emoji.ts';
import { parseMarkdown } from '../src/engine/markdown.ts';
import { DEFAULT_DOCUMENT_SETTINGS } from '../src/engine/types.ts';

Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: { location: { href: 'https://example.com/' } },
});

const emojiCases = [
  { name: 'simple emoji', input: '😀', expected: '😀' },
  { name: 'regional-indicator flag', input: '🇹🇷', expected: '🇹🇷' },
  { name: 'ZWJ sequence', input: '👩‍💻', expected: '👩‍💻' },
  { name: 'skin-tone modifier', input: '👍🏽', expected: '👍🏽' },
  { name: 'keycap sequence', input: '1️⃣', expected: '1\u20e3' },
  { name: 'variation-selector heart', input: '❤️', expected: '❤' },
];

for (const { name, input, expected } of emojiCases) {
  test(`splitTextWithEmoji preserves ${name} as one NotoEmoji run`, () => {
    assert.deepEqual(splitTextWithEmoji(input, {}), [{ text: expected, font: 'NotoEmoji' }]);
  });
}

test('splitTextWithEmoji preserves color-emoji sequences as invisible placement markers', () => {
  assert.deepEqual(splitTextWithEmoji('❤️', {}, 'color'), [
    { text: '❤️', font: 'NotoEmoji', opacity: 0 },
  ]);
});

test('splitTextWithEmoji leaves ordinary Turkish text unchanged', () => {
  assert.deepEqual(splitTextWithEmoji('Türkçe metin ışık', {}), ['Türkçe metin ışık']);
});

test('splitTextWithEmoji keeps surrounding text and inherited style intact', () => {
  const style: Style = { bold: true, color: '#201d14' };
  assert.deepEqual(splitTextWithEmoji('Önce 😀 sonra', style), [
    { text: 'Önce ', ...style },
    { text: '😀', ...style, font: 'NotoEmoji' },
    { text: ' sonra', ...style },
  ]);
});

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function findNodes(value: unknown, predicate: (node: UnknownRecord) => boolean): UnknownRecord[] {
  if (Array.isArray(value)) return value.flatMap((item) => findNodes(item, predicate));
  if (!isRecord(value)) return [];
  return [
    ...(predicate(value) ? [value] : []),
    ...Object.values(value).flatMap((child) => findNodes(child, predicate)),
  ];
}

function emojiTexts(value: unknown): string[] {
  return findNodes(value, (node) => node.font === 'NotoEmoji').map((node) => String(node.text));
}

test('createDocumentDefinition routes emoji in headings, links, inline code, and fenced code to NotoEmoji', () => {
  const markdown = `# Başlık 😀

Metin ❤️ ve [bağlantı 🚀](https://example.com).

Inline \`👩‍💻\` kod.

\`\`\`txt
Bayrak 🇹🇷 ve 👍🏽
\`\`\`
`;
  const definition = createDocumentDefinition(
    parseMarkdown(markdown),
    DEFAULT_DOCUMENT_SETTINGS,
    {},
    'emoji.pdf',
  );

  const heading = definition.content[0] as ContentText;
  const paragraph = definition.content[1] as ContentText;
  const inlineCode = findNodes(definition.content, (node) => node.background === '#efe9da');
  const codeTable = findNodes(definition.content, (node) => isRecord(node.table))[0];

  assert.deepEqual(emojiTexts(heading), ['😀']);
  assert.deepEqual(emojiTexts(paragraph).sort(), ['❤', '🚀'].sort());
  assert.deepEqual(emojiTexts(inlineCode), ['👩‍💻']);
  assert.deepEqual(emojiTexts(codeTable).sort(), ['🇹🇷', '👍🏽'].sort());
});

test('splitTextWithEmoji preserves code background while switching only emoji font', () => {
  const codeStyle: Style = { font: 'JetBrainsMono', fontSize: 10, background: '#efe9da' };
  const result = splitTextWithEmoji('kod 😀', codeStyle) as UnknownRecord[];

  assert.equal(result[0].font, 'JetBrainsMono');
  assert.equal(result[1].font, 'NotoEmoji');
  assert.equal(result[1].fontSize, 10);
  assert.equal(result[1].background, '#efe9da');
});
