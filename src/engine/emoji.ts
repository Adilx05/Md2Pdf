import type { Content, Style } from 'pdfmake/interfaces';

const EMOJI_PATTERN = /(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}[\uFE0E\uFE0F]?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F]?(?:\p{Emoji_Modifier})?)*(?:[\u{E0020}-\u{E007E}]*\u{E007F})?)/gu;
const VARIATION_SELECTORS = /[\uFE0E\uFE0F]/g;

function styledText(text: string, style: Style): Content {
  return Object.keys(style).length > 0 ? { text, ...style } : text;
}

export function splitTextWithEmoji(text: string, inheritedStyle: Style = {}): Content[] {
  const content: Content[] = [];
  let cursor = 0;

  for (const match of text.matchAll(EMOJI_PATTERN)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      content.push(styledText(text.slice(cursor, index), inheritedStyle));
    }

    content.push({
      text: match[0].replace(VARIATION_SELECTORS, ''),
      ...inheritedStyle,
      font: 'NotoEmoji',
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
