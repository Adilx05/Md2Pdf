import { PDFDocument, type PDFImage } from 'pdf-lib';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { renderEmojiPng } from './emojiCanvas';
import { getEmojiMatches } from './emoji';

GlobalWorkerOptions.workerSrc = workerUrl;

interface EmojiPlacement {
  pageIndex: number;
  emoji: string;
  png: Uint8Array;
  x: number;
  y: number;
  size: number;
}

export async function applyColorEmoji(blob: Blob): Promise<Blob> {
  const sourceBytes = new Uint8Array(await blob.arrayBuffer());
  const loadingTask = getDocument({
    data: new Uint8Array(sourceBytes),
  });
  const pdf = await loadingTask.promise;
  const placements: EmojiPlacement[] = [];

  for (let pageIndex = 1; pageIndex <= pdf.numPages; pageIndex += 1) {
    const page = await pdf.getPage(pageIndex);
    const textContent = await page.getTextContent();

    for (const item of textContent.items) {
      if (!('str' in item) || !item.str) continue;
      const matches = getEmojiMatches(item.str);
      if (matches.length === 0) continue;

      const [scaleX, , , scaleY, translateX, translateY] = item.transform;
      const width = item.width || Math.abs(scaleX) * item.str.length;
      const height = item.height || Math.abs(scaleY) || Math.abs(scaleX);

      for (const match of matches) {
        const png = await renderEmojiPng(match[0]);
        if (!png) throw new Error('A color emoji could not be rendered by this browser.');

        const offset = width * ((match.index ?? 0) / item.str.length);
        const segmentWidth = width * (match[0].length / item.str.length);
        const size = Math.max(4, Math.min(segmentWidth, height * 1.08));
        placements.push({
          pageIndex: pageIndex - 1,
          emoji: match[0],
          png,
          x: translateX + offset + (segmentWidth - size) / 2,
          y: translateY - height * 0.16,
          size,
        });
      }
    }
  }

  await loadingTask.destroy();

  if (placements.length === 0) {
    return blob;
  }

  const output = await PDFDocument.load(sourceBytes);
  const images = new Map<string, PDFImage>();

  for (const placement of placements) {
    let image = images.get(placement.emoji);
    if (!image) {
      image = await output.embedPng(placement.png);
      images.set(placement.emoji, image);
    }

    output.getPage(placement.pageIndex).drawImage(image, {
      x: placement.x,
      y: placement.y,
      width: placement.size,
      height: placement.size,
    });
  }

  const outputBytes = await output.save();
  return new Blob([outputBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
