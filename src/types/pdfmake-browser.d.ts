declare module 'pdfmake/build/pdfmake.js' {
  import type { TDocumentDefinitions } from 'pdfmake/interfaces';

  interface BrowserPdfInstance {
    getBlob(): Promise<Blob>;
  }

  interface FontFamily {
    normal: string;
    bold: string;
    italics: string;
    bolditalics: string;
  }

  interface FontContainer {
    vfs?: Record<string, string>;
    fonts?: Record<string, FontFamily>;
  }

  interface BrowserPdfMake {
    createPdf(definition: TDocumentDefinitions): BrowserPdfInstance;
    addFontContainer(container: FontContainer): void;
  }

  const pdfMake: BrowserPdfMake;
  export default pdfMake;
}

declare module 'pdfmake/build/vfs_fonts.js' {
  const fonts: Record<string, string>;
  export default fonts;
}

declare module '*.ttf?url' {
  const url: string;
  export default url;
}
