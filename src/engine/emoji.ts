import type { Content, Style } from 'pdfmake/interfaces';

export type EmojiMode = 'mono' | 'color';

const EMOJI_PATTERN = /(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}[\uFE0E\uFE0F]?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F]?(?:\p{Emoji_Modifier})?)*(?:[\u{E0020}-\u{E007E}]*\u{E007F})?)/gu;
const VARIATION_SELECTORS = /[\uFE0E\uFE0F]/g;

function styledText(text: string, style: Style): Content {
  return Object.keys(style).length > 0 ? { text, ...style } : text;
}

export function containsEmoji(text: string): boolean {
  return text.match(EMOJI_PATTERN) !== null;
}

export function getEmojiMatches(text: string): RegExpMatchArray[] {
  return [...text.matchAll(EMOJI_PATTERN)];
}

export function normalizeEmoji(emoji: string): string {
  return emoji.replace(VARIATION_SELECTORS, '');
}

export function splitTextWithEmoji(text: string, inheritedStyle: Style = {}, mode: EmojiMode = 'mono'): Content[] {
  const content: Content[] = [];
  let cursor = 0;

  for (const match of text.matchAll(EMOJI_PATTERN)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      content.push(styledText(text.slice(cursor, index), inheritedStyle));
    }

    content.push({
      text: mode === 'color' ? match[0] : normalizeEmoji(match[0]),
      ...inheritedStyle,
      font: 'NotoEmoji',
      ...(mode === 'color' ? { opacity: 0 } : {}),
    });
    cursor = index + match[0].length;
  }

  if (cursor === 0) {
    return [styledText(text, inheritedStyle)];
  }

  if (cursor < text.length) {
    content.push(styledText(text.slice(cursor), inheritedStyle));
  }

  return content;
}
