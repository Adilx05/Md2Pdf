import { useEffect, useMemo, useState } from 'react';
import MarkdownEditor from './components/MarkdownEditor';
import MarkdownPreview from './components/MarkdownPreview';
import Toolbar from './components/Toolbar';
import './styles/app.css';
import { DEFAULT_DOCUMENT_SETTINGS, type DocumentSettings } from './engine/types';
import { readMarkdownFile } from './utils/file';
import { parseFrontmatter } from './utils/frontmatter';
import { exportMarkdownToPdf } from './utils/pdf';
import { loadWorkspace, saveWorkspace } from './utils/storage';

const DEFAULT_FILE_NAME = 'markdown-export.pdf';

const SAMPLE_MARKDOWN = `# Welcome to Md2Pdf 👋

Write **Markdown** in the editor and watch the live preview on the right. When you're happy with the result, export a beautifully styled PDF — right in your browser.

## Quick Start

- Type Markdown in the left panel, or drag & drop a \`.md\` file onto the editor.
- Open **PDF page setup** in the preview toolbar to choose paper, margins, orientation, and page numbers.
- Use the **Download PDF** button when you're ready. Your PDF contains selectable, searchable text.
- Your work is autosaved in this browser. Everything runs locally; nothing is sent to a server.

### Tip

\`\`\`markdown
# A Title
A paragraph with **bold**, *italic* and \`inline code\` support.
\`\`\`
`;

function pdfFileNameFor(sourceName: string): string {
  const base = sourceName.replace(/\.(md|markdown)$/i, '').trim() || 'markdown-export';
  return `${base}.pdf`;
}

function App() {
  const [initialWorkspace] = useState(loadWorkspace);
  const [markdown, setMarkdown] = useState(initialWorkspace?.markdown ?? SAMPLE_MARKDOWN);
  const [fileName, setFileName] = useState(initialWorkspace?.fileName || DEFAULT_FILE_NAME);
  const [settings, setSettings] = useState<DocumentSettings>(initialWorkspace?.settings ?? { ...DEFAULT_DOCUMENT_SETTINGS });
  const [isExporting, setIsExporting] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  const parsedDocument = useMemo(() => parseFrontmatter(markdown), [markdown]);
  const hasContent = parsedDocument.content.trim().length > 0;
  const wordCount = useMemo(() => {
    return parsedDocument.content.trim() ? parsedDocument.content.trim().split(/\s+/).length : 0;
  }, [parsedDocument.content]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveWorkspace({ markdown, fileName, settings });
    }, 400);

    return () => window.clearTimeout(timer);
  }, [markdown, fileName, settings]);

  useEffect(() => {
    if (!feedbackMessage?.text) {
      return;
    }

    const timer = window.setTimeout(() => {
      setFeedbackMessage(null);
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [feedbackMessage]);

  const handleExport = async () => {
    if (isExporting || !hasContent) {
      return;
    }

    try {
      setIsExporting(true);
      const result = await exportMarkdownToPdf({ markdown, fileName, settings });
      setFeedbackMessage({
        text: result.warnings.length > 0
          ? `PDF exported with ${result.warnings.length} image warning${result.warnings.length === 1 ? '' : 's'}.`
          : 'PDF exported successfully.',
        type: result.warnings.length > 0 ? 'info' : 'success',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not export the PDF. Please try again.';
      setFeedbackMessage({ text: message, type: 'error' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleClear = () => {
    setMarkdown('');
    setFileName(DEFAULT_FILE_NAME);
    setFeedbackMessage({ text: 'Markdown cleared.', type: 'info' });
  };

  const handleCopyMarkdown = async () => {
    if (!markdown.trim()) return;

    try {
      await navigator.clipboard.writeText(markdown);
      setFeedbackMessage({ text: 'Markdown copied to clipboard.', type: 'success' });
    } catch {
      setFeedbackMessage({ text: 'Copy failed. Please try again.', type: 'error' });
    }
  };

  const handleMarkdownFile = async (file: File) => {
    try {
      const content = await readMarkdownFile(file);
      setMarkdown(content);
      setFileName(pdfFileNameFor(file.name));
      setFeedbackMessage({ text: `${file.name} loaded.`, type: 'success' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not read the file. Please try again.';
      setFeedbackMessage({ text: message, type: 'error' });
    }
  };

  return (
    <main className="app">
      <Toolbar
        isExporting={isExporting}
        canExport={hasContent}
        canCopy={Boolean(markdown.trim())}
        onUpload={handleMarkdownFile}
        onClear={handleClear}
        onCopyMarkdown={handleCopyMarkdown}
        onExport={handleExport}
      />

      <section className="workspace">
        <MarkdownEditor
          value={markdown}
          onChange={setMarkdown}
          onFileSelect={handleMarkdownFile}
          wordCount={wordCount}
        />
        <MarkdownPreview
          markdown={markdown}
          settings={settings}
          onSettingsChange={setSettings}
        />
      </section>

      {feedbackMessage && (
        <div className={`toast toast--${feedbackMessage.type}`} role="status" aria-live="polite">
          {feedbackMessage.text}
        </div>
      )}

      <footer className="app-foot">
        <span>Runs entirely in your browser</span>
        <i className="app-foot__dot" aria-hidden="true" />
        <span>Autosaved on this device</span>
        <i className="app-foot__dot" aria-hidden="true" />
        <span>Selectable-text PDF</span>
      </footer>
    </main>
  );
}

export default App;
