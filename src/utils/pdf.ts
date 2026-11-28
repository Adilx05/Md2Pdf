import type { ExportDocumentOptions, ExportDocumentResult } from '../engine/types';

export async function exportMarkdownToPdf(options: ExportDocumentOptions): Promise<ExportDocumentResult> {
  const { exportMarkdownToPdf: runExport } = await import('../engine/export');
  return runExport(options);
}
