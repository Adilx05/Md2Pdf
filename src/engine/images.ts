import type { Image, Nodes, Parent, Root } from 'mdast';

const MAX_IMAGES = 16;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_FETCH_TIMEOUT_MS = 12_000;
const SUPPORTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg']);

function isParent(node: Nodes): node is Nodes & Parent {
  return 'children' in node;
}

function collectImages(root: Root): Image[] {
  const images: Image[] = [];

  const visit = (node: Parent) => {
    for (const child of node.children) {
      if (child.type === 'image') {
        images.push(child);
      } else if (isParent(child)) {
        visit(child);
      }
    }
  };

  visit(root);
  return images;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.readAsDataURL(blob);
  });
}

function inferImageType(url: string): string | null {
  const pathname = new URL(url, window.location.href).pathname.toLowerCase();
  if (pathname.endsWith('.png')) return 'image/png';
  if (pathname.endsWith('.jpg') || pathname.endsWith('.jpeg')) return 'image/jpeg';
  return null;
}

async function loadImage(image: Image): Promise<string | null> {
  const source = image.url.trim();
  const base64Image = /^data:image\/(png|jpe?g);base64,/i.test(source);

  if (base64Image) {
    const approximateBytes = Math.ceil((source.length - source.indexOf(',') - 1) * 0.75);
    return approximateBytes <= MAX_IMAGE_BYTES ? source : null;
  }

  let url: URL;
  try {
    url = new URL(source, window.location.href);
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:' && !source.startsWith('data:')) {
    return null;
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });

    if (!response.ok) return null;

    const blob = await response.blob();
    const contentType = (blob.type || inferImageType(url.href) || '').split(';')[0].toLowerCase();
    if (!SUPPORTED_TYPES.has(contentType) || blob.size > MAX_IMAGE_BYTES) return null;

    return await blobToDataUrl(blob);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function resolveMarkdownImages(root: Root): Promise<string[]> {
  const images = collectImages(root);
  const warnings = new Set<string>();

  if (images.length > MAX_IMAGES) {
    warnings.add(`Only the first ${MAX_IMAGES} images can be embedded in one PDF.`);
  }

  let cursor = 0;
  const worker = async () => {
    while (cursor < images.length) {
      const currentCursor = cursor;
      cursor += 1;

      if (currentCursor >= MAX_IMAGES) continue;

      const image = images[currentCursor];
      const dataUrl = await loadImage(image);
      if (dataUrl) {
        image.url = dataUrl;
      } else {
        const label = image.alt ? `“${image.alt}”` : 'An image';
        warnings.add(`${label} could not be embedded. Use a PNG or JPEG under 10 MB with public access.`);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(4, images.length) }, () => worker()));
  return [...warnings];
}
