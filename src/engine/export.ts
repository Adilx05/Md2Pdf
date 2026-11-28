import { parseFrontmatter } from '../utils/frontmatter';
import { createDocumentDefinition } from './convert';
import { detectEmojiMode } from './emojiCanvas';
import { containsEmoji } from './emoji';
import { resolveMarkdownImages } from './images';
import { parseMarkdown } from './markdown';
import { createPdfBlob } from './pdfmakeRuntime';
import {
  DEFAULT_DOCUMENT_SETTINGS,
  type ExportDocumentOptions,
  type ExportDocumentResult,
} from './types';

function safeFileName(fileName: string): string {
  const base = fileName
    .replace(/\.pdf$/i, '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '')
    .slice(0, 100);

  return `${base || 'markdown-export'}.pdf`;
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function exportMarkdownToPdf(options: ExportDocumentOptions): Promise<ExportDocumentResult> {
  const { markdown, fileName } = options;
  const settings = options.settings ?? DEFAULT_DOCUMENT_SETTINGS;
  const { data, content } = parseFrontmatter(markdown);

  if (!content.trim()) {
    throw new Error('There is no document content to export. Add some Markdown and try again.');
  }

  const root = parseMarkdown(content);
  const warnings = await resolveMarkdownImages(root);
  const emojiMode = containsEmoji(content) ? await detectEmojiMode() : 'mono';
  const definition = createDocumentDefinition(root, settings, data, fileName, emojiMode);
  let blob = await createPdfBlob(definition);

  if (emojiMode === 'color') {
    const { applyColorEmoji } = await import('./colorEmoji');
    blob = await applyColorEmoji(blob);
  }

  downloadBlob(blob, safeFileName(fileName));

  return { warnings };
}
