import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import pdfMakeInstance from 'pdfmake';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createDocumentDefinition } from '../src/engine/convert.ts';
import { parseMarkdown } from '../src/engine/markdown.ts';
import { DEFAULT_DOCUMENT_SETTINGS } from '../src/engine/types.ts';

Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: { location: { href: 'https://example.com/' } },
});

function font(relativePath: string): Buffer {
  return readFileSync(new URL(relativePath, import.meta.url));
}

interface FontFamily {
  normal: Buffer;
  bold: Buffer;
  italics: Buffer;
  bolditalics: Buffer;
}

interface ServerPdfMake {
  addFonts(fonts: Record<string, FontFamily>): void;
  setUrlAccessPolicy(policy: () => boolean): void;
  setLocalAccessPolicy(policy: () => boolean): void;
  createPdf(definition: TDocumentDefinitions): { getBuffer(): Promise<Buffer> };
}

test('PDF export embeds emoji glyphs in a separate font and preserves simple, flag, ZWJ, skin-tone, and keycap emoji', async () => {
  const printer = pdfMakeInstance as unknown as ServerPdfMake;
  printer.addFonts({
    Roboto: {
      normal: font('../node_modules/pdfmake/fonts/Roboto/Roboto-Regular.ttf'),
      bold: font('../node_modules/pdfmake/fonts/Roboto/Roboto-Medium.ttf'),
      italics: font('../node_modules/pdfmake/fonts/Roboto/Roboto-Italic.ttf'),
      bolditalics: font('../node_modules/pdfmake/fonts/Roboto/Roboto-MediumItalic.ttf'),
    },
    JetBrainsMono: {
      normal: font('../src/assets/fonts/JetBrainsMono-Regular.ttf'),
      bold: font('../src/assets/fonts/JetBrainsMono-Bold.ttf'),
      italics: font('../src/assets/fonts/JetBrainsMono-Regular.ttf'),
      bolditalics: font('../src/assets/fonts/JetBrainsMono-Bold.ttf'),
    },
    NotoEmoji: {
      normal: font('../src/assets/fonts/NotoEmoji-Regular.ttf'),
      bold: font('../src/assets/fonts/NotoEmoji-Regular.ttf'),
      italics: font('../src/assets/fonts/NotoEmoji-Regular.ttf'),
      bolditalics: font('../src/assets/fonts/NotoEmoji-Regular.ttf'),
    },
  });
  printer.setUrlAccessPolicy(() => false);
  printer.setLocalAccessPolicy(() => false);

  const markdown = `# Emoji PDF testi 😀

Türkçe metin ❤️ ve bayrak 🇹🇷.

Teknoloji 👩‍💻, başparmak 👍🏽 ve tuş 1️⃣.

Inline \`😀\` kod.

\`\`\`txt
🚀 😀 🇹🇷 👩‍💻 👍🏽 1️⃣
\`\`\`
`;
  const definition = createDocumentDefinition(
    parseMarkdown(markdown),
    DEFAULT_DOCUMENT_SETTINGS,
    { title: 'Emoji PDF testi' },
    'emoji-test.pdf',
  );
  const buffer = await printer.createPdf(definition).getBuffer();
  writeFileSync(new URL('../.testagent/emoji-test.pdf', import.meta.url), buffer);

  const loadingTask = getDocument({ data: new Uint8Array(buffer), useWorker: false, isEvalSupported: false });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1);
  const textContent = await page.getTextContent();
  const textItems = textContent.items.filter((item) => 'str' in item);
  const allText = textItems.map((item) => item.str).join('');
  const emojiItems = textItems.filter((item) => /\p{Emoji_Presentation}|\p{Extended_Pictographic}|[\u20e3]/u.test(item.str));
  const emojiFontNames = new Set(emojiItems.map((item) => item.fontName));
  const latinFontNames = new Set(
    textItems.filter((item) => /Türkçe metin|Emoji PDF testi/.test(item.str)).map((item) => item.fontName),
  );

  assert.ok(emojiItems.length >= 7, 'Expected multiple emoji text items in the generated PDF');
  assert.ok(emojiFontNames.size === 1, 'Expected all emoji glyphs to share one embedded font');
  assert.ok([...emojiFontNames].every((fontName) => !latinFontNames.has(fontName)), 'Emoji must use a font separate from Latin text');
  assert.match(allText, /Türkçe metin/);
  assert.match(allText, /😀/);
  assert.match(allText, /🇹🇷/);
  assert.match(allText, /👩‍💻/);
  assert.match(allText, /👍🏽/);
  assert.match(allText, /1⃣/);
  await loadingTask.destroy();
});
