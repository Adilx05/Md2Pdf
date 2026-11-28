import {
  DEFAULT_DOCUMENT_SETTINGS,
  type DocumentSettings,
  type PageOrientation,
  type PageSize,
} from '../engine/types';

const STORAGE_KEY = 'md2pdf.workspace.v1';

export interface StoredWorkspace {
  version: 1;
  markdown: string;
  fileName: string;
  settings: DocumentSettings;
  savedAt: number;
}

function isPageSize(value: unknown): value is PageSize {
  return value === 'A4' || value === 'LETTER';
}

function isOrientation(value: unknown): value is PageOrientation {
  return value === 'portrait' || value === 'landscape';
}

function isDocumentSettings(value: unknown): value is DocumentSettings {
  if (!value || typeof value !== 'object') return false;
  const settings = value as Record<string, unknown>;
  return (
    isPageSize(settings.pageSize) &&
    isOrientation(settings.orientation) &&
    typeof settings.margin === 'number' &&
    settings.margin >= 8 &&
    settings.margin <= 28 &&
    [10, 11, 12].includes(settings.fontSize as number) &&
    typeof settings.pageNumbers === 'boolean'
  );
}

export function loadWorkspace(): StoredWorkspace | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (
      value.version !== 1 ||
      typeof value.markdown !== 'string' ||
      typeof value.fileName !== 'string' ||
      !isDocumentSettings(value.settings)
    ) {
      return null;
    }

    return {
      version: 1,
      markdown: value.markdown,
      fileName: value.fileName,
      settings: value.settings,
      savedAt: typeof value.savedAt === 'number' ? value.savedAt : 0,
    };
  } catch {
    return null;
  }
}

export function saveWorkspace(workspace: Omit<StoredWorkspace, 'version' | 'savedAt'>): boolean {
  try {
    const value: StoredWorkspace = { ...workspace, version: 1, savedAt: Date.now() };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function resetDocumentSettings(): DocumentSettings {
  return { ...DEFAULT_DOCUMENT_SETTINGS };
}
