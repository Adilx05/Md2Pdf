import type { EmojiMode } from './emoji';

const EMOJI_FONT_STACK = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Twemoji Mozilla", sans-serif';
const renderedEmoji = new Map<string, Promise<Uint8Array | null>>();
let modeDetection: Promise<EmojiMode> | null = null;

function prepareCanvas(size: number, fontSize: number): CanvasRenderingContext2D | null {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.font = `${fontSize}px ${EMOJI_FONT_STACK}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  return context;
}

export function detectEmojiMode(): Promise<EmojiMode> {
  if (!modeDetection) {
    modeDetection = Promise.resolve().then(() => {
      const context = prepareCanvas(96, 72);
      if (!context) return 'mono';
      context.fillText('😀', 48, 50);
      const pixels = context.getImageData(0, 0, 96, 96).data;
      let coloredPixels = 0;

      for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index + 3] < 32) continue;
        const max = Math.max(pixels[index], pixels[index + 1], pixels[index + 2]);
        const min = Math.min(pixels[index], pixels[index + 1], pixels[index + 2]);
        if (max - min > 24) coloredPixels += 1;
      }

      return coloredPixels > 12 ? 'color' : 'mono';
    });
  }

  return modeDetection;
}

export function renderEmojiPng(emoji: string): Promise<Uint8Array | null> {
  const cached = renderedEmoji.get(emoji);
  if (cached) return cached;

  const rendering = Promise.resolve().then(() => {
    const context = prepareCanvas(160, 128);
    if (!context) return null;
    context.fillText(emoji, 80, 84);
    const pixels = context.getImageData(0, 0, 160, 160).data;
    let opaquePixels = 0;
    for (let index = 3; index < pixels.length; index += 4) {
      if (pixels[index] > 0) opaquePixels += 1;
    }
    if (opaquePixels === 0) return null;

    const dataUrl = context.canvas.toDataURL('image/png');
    const binary = atob(dataUrl.split(',')[1] || '');
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  });

  renderedEmoji.set(emoji, rendering);
  return rendering;
}
