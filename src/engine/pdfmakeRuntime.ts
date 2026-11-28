import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import pdfMake from 'pdfmake/build/pdfmake.js';
import pdfFonts from 'pdfmake/build/vfs_fonts.js';
import jetBrainsMonoBoldUrl from '../assets/fonts/JetBrainsMono-Bold.ttf?url';
import jetBrainsMonoRegularUrl from '../assets/fonts/JetBrainsMono-Regular.ttf?url';
import notoEmojiRegularUrl from '../assets/fonts/NotoEmoji-Regular.ttf?url';

let initialization: Promise<void> | null = null;

function loadFontAsBase64(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error('A PDF font could not be loaded.');
        return response.blob();
      })
      .then((blob) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(new Error('A PDF font could not be read.'));
        reader.readAsDataURL(blob);
      })
      .catch(reject);
  });
}

function initializePdfMake(): Promise<void> {
  if (!initialization) {
    initialization = Promise.all([
      loadFontAsBase64(jetBrainsMonoRegularUrl),
      loadFontAsBase64(jetBrainsMonoBoldUrl),
      loadFontAsBase64(notoEmojiRegularUrl),
    ]).then(([regular, bold, emoji]) => {
      pdfMake.addFontContainer({
        vfs: {
          ...pdfFonts,
          'JetBrainsMono-Regular.ttf': regular,
          'JetBrainsMono-Bold.ttf': bold,
          'NotoEmoji-Regular.ttf': emoji,
        },
        fonts: {
          JetBrainsMono: {
            normal: 'JetBrainsMono-Regular.ttf',
            bold: 'JetBrainsMono-Bold.ttf',
            italics: 'JetBrainsMono-Regular.ttf',
            bolditalics: 'JetBrainsMono-Bold.ttf',
          },
          NotoEmoji: {
            normal: 'NotoEmoji-Regular.ttf',
            bold: 'NotoEmoji-Regular.ttf',
            italics: 'NotoEmoji-Regular.ttf',
            bolditalics: 'NotoEmoji-Regular.ttf',
          },
        },
      });
    });
  }

  return initialization;
}

export async function createPdfBlob(definition: TDocumentDefinitions): Promise<Blob> {
  await initializePdfMake();
  return pdfMake.createPdf(definition).getBlob();
}
