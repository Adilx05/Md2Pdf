import assert from 'node:assert/strict';
import test from 'node:test';
import { createDocumentDefinition } from '../src/engine/convert.ts';
import { parseMarkdown } from '../src/engine/markdown.ts';
import { DEFAULT_DOCUMENT_SETTINGS } from '../src/engine/types.ts';

Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: { location: { href: 'https://example.com/' } },
});

test('createDocumentDefinition gives blockquotes a visible left accent bar', () => {
  const definition = createDocumentDefinition(
    parseMarkdown('> Blazor WebAssembly + ASP.NET Core API + SignalR + PostgreSQL `LISTEN/NOTIFY`'),
    DEFAULT_DOCUMENT_SETTINGS,
    {},
    'blockquote.pdf',
  );
  const blockquote = definition.content[0] as unknown as {
    table: { body: Array<Array<Record<string, unknown>>> };
  };
  const [accentCell, contentCell] = blockquote.table.body[0];

  assert.equal(accentCell.fillColor, '#de8325');
  assert.equal(contentCell.fillColor, '#f6f2e7');
});
