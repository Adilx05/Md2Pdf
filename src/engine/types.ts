export type PageSize = 'A4' | 'LETTER';
export type PageOrientation = 'portrait' | 'landscape';

export interface DocumentSettings {
  pageSize: PageSize;
  orientation: PageOrientation;
  margin: number;
  fontSize: number;
  pageNumbers: boolean;
}

export interface ExportDocumentOptions {
  markdown: string;
  fileName: string;
  settings: DocumentSettings;
}

export interface ExportDocumentResult {
  warnings: string[];
}

export const DEFAULT_DOCUMENT_SETTINGS: DocumentSettings = {
  pageSize: 'A4',
  orientation: 'portrait',
  margin: 16,
  fontSize: 11,
  pageNumbers: true,
};
