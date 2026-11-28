import type {
  Content,
  ContentOrderedList,
  ContentText,
  ContentUnorderedList,
  Style,
  TableCell,
  TDocumentDefinitions,
} from 'pdfmake/interfaces';
import type {
  AlignType,
  List,
  ListItem,
  Nodes,
  Parent,
  PhrasingContent,
  Root,
  RootContent,
  Table,
} from 'mdast';
import { splitTextWithEmoji, type EmojiMode } from './emoji';
import type { DocumentSettings } from './types';

const INK = '#201d14';
const MUTED_INK = '#625b4b';
const ACCENT = '#3e5b37';
const LINE = '#d7cfba';
const PAPER = '#f6f2e7';
const MM_TO_PT = 72 / 25.4;

interface ConversionContext {
  settings: DocumentSettings;
  contentWidth: number;
  footnoteNumbers: Map<string, number>;
  emojiMode: EmojiMode;
}

function nodeText(node: Nodes): string {
  if (node.type === 'image') return node.alt || '';
  if (node.type === 'break') return '\n';
  if ('value' in node && typeof node.value === 'string') return node.value;
  if ('children' in node) return (node as Parent).children.map(nodeText).join('');
  return '';
}

function styledText(text: string, style: Style): Content {
  return Object.keys(style).length > 0 ? { text, ...style } : text;
}

function safeLinkUrl(value: string): string | undefined {
  try {
    const url = new URL(value, window.location.href);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) return url.href;
  } catch {
    return undefined;
  }
  return undefined;
}

function inlineContent(
  nodes: readonly PhrasingContent[] | undefined,
  context: ConversionContext,
  inheritedStyle: Style = {},
): Content[] {
  if (!nodes) return [];

  return nodes.map((node): Content => {
    switch (node.type) {
      case 'text': {
        const parts = splitTextWithEmoji(node.value, inheritedStyle, context.emojiMode);
        return parts.length === 1 ? parts[0] : { text: parts };
      }
      case 'strong':
        return { text: inlineContent(node.children, context, { ...inheritedStyle, bold: true }) };
      case 'emphasis':
        return { text: inlineContent(node.children, context, { ...inheritedStyle, italics: true }) };
      case 'delete':
        return {
          text: inlineContent(node.children, context, {
            ...inheritedStyle,
            decoration: 'lineThrough',
            color: MUTED_INK,
          }),
        };
      case 'inlineCode':
        return {
          text: splitTextWithEmoji(node.value, {
            ...inheritedStyle,
            font: 'JetBrainsMono',
            fontSize: Math.max(8, (inheritedStyle.fontSize ?? context.settings.fontSize) - 0.5),
            background: '#efe9da',
          }, context.emojiMode),
        };
      case 'link': {
        const children = inlineContent(node.children, context, inheritedStyle);
        const href = safeLinkUrl(node.url);
        return href
          ? { text: children, link: href, color: ACCENT, decoration: 'underline' }
          : { text: children };
      }
      case 'break':
        return { text: '\n', ...inheritedStyle };
      case 'footnoteReference': {
        const number = context.footnoteNumbers.get(node.identifier);
        return number ? { text: `[${number}]`, sup: true, color: ACCENT } : '';
      }
      case 'image':
        return styledText(`[Image: ${node.alt || 'see block image'}]`, {
          ...inheritedStyle,
          italics: true,
          color: MUTED_INK,
        });
      case 'html':
        return '';
      default:
        return styledText(nodeText(node), inheritedStyle);
    }
  });
}

function listItemContent(item: ListItem, context: ConversionContext): Content {
  const content: Content[] = [];

  for (const child of item.children) {
    if (child.type === 'paragraph') {
      content.push({ text: inlineContent(child.children, context), margin: [0, 0, 0, 3] });
    } else if (child.type === 'list') {
      content.push({ ...convertList(child, context), margin: [0, 0, 0, 2] });
    } else {
      content.push(...convertBlocks([child], context));
    }
  }

  if (typeof item.checked === 'boolean') {
    content.unshift({
      text: item.checked ? '[x] ' : '[ ] ',
      bold: true,
      color: item.checked ? ACCENT : MUTED_INK,
      margin: [0, 0, 2, 0],
    });
  }

  return { stack: content };
}

function convertList(list: List, context: ConversionContext): ContentOrderedList | ContentUnorderedList {
  const items = list.children.map((item) => listItemContent(item, context));
  if (list.ordered) {
    return {
      ol: items,
      type: 'decimal',
      start: list.start ?? 1,
      margin: [0, 2, 0, 8],
    };
  }

  return { ul: items, margin: [0, 2, 0, 8] };
}

function tableAlignment(alignment: AlignType | undefined): Style['alignment'] {
  return alignment ?? 'left';
}

function tableCellContent(cell: Table['children'][number]['children'][number], context: ConversionContext): ContentText {
  return { text: inlineContent(cell.children, context) };
}

function convertTable(table: Table, context: ConversionContext): Content {
  const hasHeader = table.children.length > 0;
  const body = table.children.map((row, rowIndex): TableCell[] =>
    row.children.map((cell, columnIndex) => {
      const content = tableCellContent(cell, context);
      const styledContent = {
        ...content,
        fontSize: Math.max(8.5, context.settings.fontSize - 0.5),
        alignment: tableAlignment(table.align?.[columnIndex]),
        margin: [4, 4, 4, 4],
        ...(rowIndex === 0 && hasHeader ? { bold: true, fillColor: PAPER } : {}),
      };

      return styledContent as unknown as TableCell;
    }),
  );

  return {
    table: {
      body,
      widths: Array.from({ length: table.align?.length || table.children[0]?.children.length || 1 }, () => '*'),
      headerRows: hasHeader ? 1 : 0,
      dontBreakRows: true,
      layout: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => LINE,
        vLineColor: () => LINE,
        paddingLeft: () => 4,
        paddingRight: () => 4,
        paddingTop: () => 4,
        paddingBottom: () => 4,
      },
    },
    margin: [0, 4, 0, 12],
  } as unknown as Content;
}

function convertBlock(node: RootContent, context: ConversionContext): Content[] {
  switch (node.type) {
    case 'paragraph': {
      const meaningfulChildren = node.children.filter((child) => child.type !== 'text' || child.value.trim());
      if (meaningfulChildren.length > 0 && meaningfulChildren.every((child) => child.type === 'image')) {
        return meaningfulChildren.flatMap((child) => convertBlock(child, context));
      }
      return [{ text: inlineContent(node.children, context), style: 'body', margin: [0, 0, 0, 8] }];
    }
    case 'heading':
      return [{
        text: inlineContent(node.children, context),
        style: `heading${node.depth}`,
        unbreakable: true,
      }];
    case 'blockquote':
      return [{
        table: {
          body: [[
            { text: '', fillColor: '#de8325', border: [false, false, false, false] },
            {
              stack: convertBlocks(node.children, context),
              fillColor: PAPER,
              color: MUTED_INK,
              border: [false, false, false, false],
            },
          ]],
          widths: [3, context.contentWidth - 3],
          layout: {
            hLineWidth: () => 0,
            vLineWidth: () => 0,
            paddingLeft: (columnIndex: number) => columnIndex === 0 ? 0 : 10,
            paddingRight: (columnIndex: number) => columnIndex === 0 ? 0 : 8,
            paddingTop: () => 6,
            paddingBottom: () => 6,
            defaultBorder: [false, false, false, false],
          },
        },
        margin: [0, 4, 0, 12],
      } as unknown as Content];
    case 'code':
      return [{
        table: {
          body: [[{
            text: splitTextWithEmoji(node.value || '', {
              font: 'JetBrainsMono',
              fontSize: Math.max(8, context.settings.fontSize - 1),
            }, context.emojiMode),
            style: 'codeBlock',
            fillColor: INK,
            border: [false, false, false, false],
          }]],
          widths: [context.contentWidth],
          layout: {
            hLineWidth: () => 0,
            vLineWidth: () => 0,
            paddingLeft: () => 10,
            paddingRight: () => 10,
            paddingTop: () => 9,
            paddingBottom: () => 9,
            fillColor: () => INK,
            defaultBorder: [false, false, false, false],
          },
        },
        margin: [0, 2, 0, 12],
      } as unknown as Content];
    case 'list':
      return [convertList(node, context)];
    case 'table':
      return [convertTable(node, context)];
    case 'thematicBreak':
      return [{
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: context.contentWidth, y2: 0, lineWidth: 0.7, lineColor: LINE }],
        margin: [0, 6, 0, 14],
      }];
    case 'image':
      return /^data:image\/(?:png|jpe?g);base64,/i.test(node.url)
        ? [{ image: node.url, fit: [context.contentWidth, 360], alignment: 'center', margin: [0, 4, 0, 12] }]
        : [{ text: `[Image: ${node.alt || 'unavailable'}]`, style: 'imagePlaceholder', margin: [0, 4, 0, 12] }];
    case 'definition':
    case 'footnoteDefinition':
    case 'html':
    case 'yaml':
      return [];
    case 'break':
      return [{ text: '\n' }];
    default:
      return nodeText(node) ? [{ text: nodeText(node), style: 'body' }] : [];
  }
}

function convertBlocks(nodes: readonly RootContent[], context: ConversionContext): Content[] {
  return nodes.flatMap((node) => convertBlock(node, context));
}

function withFootnoteMarker(content: Content[], marker: string): Content[] {
  const [first, ...rest] = content;
  if (first && typeof first === 'object' && !Array.isArray(first) && 'text' in first) {
    const paragraph = first as ContentText;
    return [{ ...paragraph, text: [{ text: marker, bold: true, color: ACCENT }, paragraph.text] }, ...rest];
  }
  return [{ text: marker, bold: true, color: ACCENT }, ...content];
}

function createStyles(fontSize: number): Record<string, Style> {
  return {
    body: { fontSize, lineHeight: 1.45, color: INK },
    heading1: { fontSize: fontSize + 13, bold: true, color: INK, margin: [0, 0, 0, 12], lineHeight: 1.12 },
    heading2: { fontSize: fontSize + 8, bold: true, color: INK, margin: [14, 0, 0, 8], lineHeight: 1.18 },
    heading3: { fontSize: fontSize + 4, bold: true, color: INK, margin: [12, 0, 0, 6], lineHeight: 1.25 },
    heading4: { fontSize: fontSize + 2, bold: true, color: INK, margin: [10, 0, 0, 5] },
    heading5: { fontSize: fontSize + 1, bold: true, color: INK, margin: [10, 0, 0, 4] },
    heading6: { fontSize, bold: true, color: MUTED_INK, margin: [10, 0, 0, 4], characterSpacing: 0.4 },
    codeBlock: {
      font: 'JetBrainsMono',
      fontSize: Math.max(8, fontSize - 1),
      lineHeight: 1.35,
      color: '#efe9d8',
      preserveLeadingSpaces: true,
    },
    footnote: { fontSize: Math.max(8.5, fontSize - 1), color: MUTED_INK, margin: [0, 0, 0, 5] },
    imagePlaceholder: { italics: true, color: MUTED_INK, alignment: 'center' },
  };
}

function contentWidth(settings: DocumentSettings): number {
  const pageWidth = settings.pageSize === 'A4' ? 210 : 215.9;
  const width = settings.orientation === 'landscape' ? (settings.pageSize === 'A4' ? 297 : 279.4) : pageWidth;
  return (width - settings.margin * 2) * MM_TO_PT;
}

export function createDocumentDefinition(
  root: Root,
  settings: DocumentSettings,
  metadata: Record<string, string>,
  fileName: string,
  emojiMode: EmojiMode = 'mono',
): TDocumentDefinitions {
  const footnoteDefinitions = root.children.filter((node) => node.type === 'footnoteDefinition');
  const footnoteNumbers = new Map(footnoteDefinitions.map((node, index) => [node.identifier, index + 1]));
  const context: ConversionContext = {
    settings,
    contentWidth: contentWidth(settings),
    footnoteNumbers,
    emojiMode,
  };

  const content = convertBlocks(root.children, context);

  if (footnoteDefinitions.length > 0) {
    content.push({ text: 'Footnotes', style: 'heading2' });
    for (const definition of footnoteDefinitions) {
      const number = footnoteNumbers.get(definition.identifier) ?? 0;
      content.push({
        stack: withFootnoteMarker(convertBlocks(definition.children, context), `[${number}] `),
        margin: [0, 0, 0, 6],
      });
    }
  }

  const title = metadata.title || fileName.replace(/\.pdf$/i, '') || 'Markdown document';

  return {
    content,
    pageSize: settings.pageSize,
    pageOrientation: settings.orientation,
    pageMargins: [settings.margin, settings.margin, settings.margin, settings.margin + (settings.pageNumbers ? 8 : 0)],
    defaultStyle: { font: 'Roboto', fontSize: settings.fontSize, lineHeight: 1.45, color: INK },
    styles: createStyles(settings.fontSize),
    info: {
      title,
      ...(metadata.author ? { author: metadata.author } : {}),
      ...(metadata.subject ? { subject: metadata.subject } : {}),
      ...(metadata.keywords ? { keywords: metadata.keywords } : {}),
      creator: 'Md2Pdf',
      producer: 'Md2Pdf document engine',
    },
    footer: settings.pageNumbers
      ? (currentPage: number, pageCount: number) => ({
          text: `${currentPage} / ${pageCount}`,
          alignment: 'right',
          fontSize: 8,
          color: MUTED_INK,
        })
      : undefined,
  };
}
