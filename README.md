# Md2Pdf

Md2Pdf is a React + Vite application that runs in the browser and lets you edit Markdown with live preview, then export it as a real, text-based PDF.

## Project Goal

The goal of this project is to provide a **backend-free** document workflow for writing Markdown, previewing it instantly, configuring the page, and generating a shareable PDF. The app runs entirely on the client side.

Unlike screenshot-based converters, Md2Pdf builds a structured document and lays it out with a PDF engine. Text remains selectable and searchable in the exported file.

## Features

- Live Markdown editor with real-time preview
- GFM support via `remark-gfm`, including tables, task lists, strikethrough, autolinks, and footnotes
- `.md` / `.markdown` file upload through a file picker or editor drag-and-drop
- One-click copy to clipboard
- A4 or Letter paper, portrait or landscape orientation
- Adjustable margins, text size, and optional page numbers
- Text-based PDF export with embedded fonts and document metadata
- Color emoji rendering through the browser's native emoji font, with a monochrome fallback
- Standalone PNG/JPEG embedding with clear warnings for unsupported images
- Local autosave for the document, file name, and page settings
- Content clearing and word count display
- Responsive desktop and mobile layouts
- GitHub Pages-compatible publishing through Vite `base` configuration

## Tech Stack

- **React 18** — UI
- **TypeScript** — type safety
- **Vite 5** — development and production tooling
- **react-markdown + remark-gfm** — live HTML preview
- **unified + remark-parse + remark-gfm** — structured Markdown document parsing
- **pdfmake** — browser-based document layout and PDF generation
- **PDF.js + pdf-lib** — color emoji placement in the generated PDF
- **JetBrains Mono** — embedded Unicode code font (SIL Open Font License)
- **Noto Emoji** — embedded Unicode emoji metrics and fallback font (SIL Open Font License)
- **GitHub Actions** — automatic GitHub Pages deployment

The PDF engine and its fonts are loaded only when the user exports a document.

## Setup and Run

> Node.js 20.19+ is recommended.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the development server:

   ```bash
   npm run dev
   ```

3. Build for production:

   ```bash
   npm run build
   ```

4. Preview the production build locally:

   ```bash
   npm run preview
   ```

## Tests

Run the emoji unit and real-PDF integration tests:

```bash
npm test
```

The suite covers simple emoji, flags, ZWJ sequences, skin-tone modifiers, keycaps, color-placement markers, mixed inline text, headings, links, inline code, fenced code, blockquote accent bars, and the generated PDF's emoji font usage.

## How the Document Engine Works

```text
Markdown + frontmatter
        ↓
MDAST document tree
        ↓
Block/inline PDF conversion
        ↓
pdfmake pagination and layout
        ↓
Text-based PDF download
```

The main engine modules are:

- `src/engine/markdown.ts` — Markdown parsing
- `src/engine/images.ts` — safe image loading and validation
- `src/engine/convert.ts` — document styles, blocks, lists, tables, code, and footnotes
- `src/engine/pdfmakeRuntime.ts` — browser PDF runtime and embedded fonts
- `src/engine/emojiCanvas.ts` — native color emoji rasterization and capability detection
- `src/engine/colorEmoji.ts` — PDF.js text positioning and pdf-lib image placement
- `src/engine/export.ts` — PDF generation and download
- `src/utils/storage.ts` — local workspace persistence

Frontmatter fields such as `title`, `author`, `subject`, and `keywords` are used as PDF metadata. The frontmatter block itself is not rendered in the document.

## PDF Page Setup

Open **PDF page setup** in the preview toolbar to configure:

- Paper size: A4 or Letter
- Orientation: portrait or landscape
- Margins: 8–28 mm
- Body text size: 10, 11, or 12 pt
- Page numbers: on or off

These settings affect the exported PDF. The live preview remains a continuous content preview rather than a paginated WYSIWYG canvas.

## Local Autosave

The current Markdown, export file name, and page settings are saved to `localStorage` after a short delay. Refreshing the page restores the workspace.

Nothing is uploaded to an application server. If browser storage is unavailable or full, the app still works for the current session, but autosave may not persist.

## `VITE_BASE_PATH` for GitHub Pages

In Vite config, the `base` value is read from `VITE_BASE_PATH`. When deploying under a repository path, run build like this:

```bash
VITE_BASE_PATH=/<repo>/ npm run build
```

Example:

```bash
VITE_BASE_PATH=/Md2Pdf/ npm run build
```

This ensures asset paths resolve correctly on GitHub Pages.

### Common Error: `GET .../src/main.tsx 404`

If you see `GET https://<username>.github.io/src/main.tsx 404` in the browser console, one of these is usually the cause:

1. **Wrong URL was opened.**  
   The project page is usually: `https://<username>.github.io/<repo>/`  
   Example: `https://adilx05.github.io/Md2Pdf/`

2. **Source files were published instead of `dist/`.**  
   Ensure your Pages source is the built output (`dist`) through GitHub Actions or `gh-pages -d dist`.

In this repo, `vite.config.ts` detects the repository name in CI (`GITHUB_REPOSITORY`) and automatically sets `base` to `/<repo>/`. Project-page deploys therefore resolve paths correctly even without `VITE_BASE_PATH`.

## Automatic GitHub Pages Deploy

`.github/workflows/deploy.yml` runs automatic GitHub Pages deployment on every push to `main`. The workflow installs Node, installs dependencies, builds with `VITE_BASE_PATH=/${{ github.event.repository.name }}/ npm run build`, then publishes the Pages artifact.

## Manual `gh-pages` Deployment

1. Ensure your branch is up to date.
2. Install dependencies with `npm install`.
3. Build with the correct base path:

   ```bash
   VITE_BASE_PATH=/<repo>/ npm run build
   ```

4. Publish `dist/`:

   ```bash
   npx gh-pages -d dist
   ```

5. In GitHub settings, open **Settings → Pages** and set the source to `gh-pages` when using the branch method.
6. Open the published URL and test the app.

## Document Engine Limitations

- **Very large documents:** Layout and PDF generation run on the browser's main thread and can take time or memory for large files.
- **External images:** Remote images must allow CORS. Blocked, unsupported, or oversized images are replaced with a placeholder and reported after export.
- **Image limits:** Up to 16 standalone PNG/JPEG images, each under 10 MB, can be embedded in one export.
- **Inline images:** Images mixed into a paragraph are represented as text placeholders; standalone image blocks are embedded.
- **Color emoji:** Color output uses the browser/OS emoji font. If no color emoji font is available, the embedded Noto Emoji fallback is used.
- **Raw HTML:** Raw HTML nodes are not rendered in the PDF.
- **Complex layout:** The engine handles standard Markdown documents, not arbitrary desktop-publishing layouts, floating objects, or multi-column sections.
- **Preview differences:** The live preview is styled HTML; the PDF uses its own document styles and pagination.

## License

No project license file has been defined for this repository yet. JetBrains Mono and Noto Emoji are distributed under the SIL Open Font License; their licenses are included at `src/assets/fonts/JetBrainsMono-OFL.txt` and `src/assets/fonts/NotoEmoji-OFL.txt`.
