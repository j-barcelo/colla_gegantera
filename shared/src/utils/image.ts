import { sharedCa } from '../locales/ca';

export interface OptimizedImageResult {
  file: File;
  previewUrl: string;
}

const DEFAULT_AVATAR_SIZE = 512;
const DEFAULT_POSTER_MAX_WIDTH = 1200;
const DEFAULT_WEBP_QUALITY = 0.82;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(sharedCa.feedback.imageLoadError));
    img.src = src;
  });
}

async function canvasToWebpFile(
  canvas: HTMLCanvasElement,
  sourceName: string,
  fallbackBaseName: string,
  quality: number,
): Promise<OptimizedImageResult> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/webp', quality);
  });

  if (!blob) throw new Error(sharedCa.feedback.imageWebpError);

  const baseName = sourceName.replace(/\.[^.]+$/, '') || fallbackBaseName;
  const webpFile = new File([blob], `${baseName}.webp`, { type: 'image/webp' });
  const previewUrl = URL.createObjectURL(webpFile);

  return { file: webpFile, previewUrl };
}

/**
 * Center-crops and resizes an image file to a square WebP on the client using Canvas.
 */
export async function optimizeAvatarToWebp(
  sourceFile: File,
  targetSize: number = DEFAULT_AVATAR_SIZE,
  quality: number = DEFAULT_WEBP_QUALITY,
): Promise<OptimizedImageResult> {
  const sourceUrl = URL.createObjectURL(sourceFile);

  try {
    const img = await loadImageElement(sourceUrl);
    const width = img.naturalWidth || img.width || targetSize;
    const height = img.naturalHeight || img.height || targetSize;

    const cropSide = Math.min(width, height);
    const sx = Math.floor((width - cropSide) / 2);
    const sy = Math.floor((height - cropSide) / 2);
    const outputSide = Math.min(targetSize, cropSide);

    const canvas = document.createElement('canvas');
    canvas.width = outputSide;
    canvas.height = outputSide;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error(sharedCa.feedback.imageCanvasError);
    }

    ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, outputSide, outputSide);

    return await canvasToWebpFile(canvas, sourceFile.name, 'avatar', quality);
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

/**
 * Resizes an event poster image proportionally and converts it to WebP on the client.
 */
export async function optimizePosterToWebp(
  sourceFile: File,
  maxWidth: number = DEFAULT_POSTER_MAX_WIDTH,
  quality: number = DEFAULT_WEBP_QUALITY,
): Promise<OptimizedImageResult> {
  const sourceUrl = URL.createObjectURL(sourceFile);

  try {
    const img = await loadImageElement(sourceUrl);
    const naturalWidth = img.naturalWidth || img.width || maxWidth;
    const naturalHeight = img.naturalHeight || img.height || maxWidth;
    const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(naturalHeight * scale));

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(sharedCa.feedback.imageCanvasError);

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    return await canvasToWebpFile(canvas, sourceFile.name, 'poster', quality);
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}
