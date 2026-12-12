import { sharedCa } from '../../locales/ca';

export interface OptimizedImageResult {
  file: File;
  previewUrl: string;
}

export interface OptimizedGalleryPhotoResult extends OptimizedImageResult {
  thumbnailFile: File;
}

interface DrawableImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

const DEFAULT_AVATAR_SIZE = 512;
const DEFAULT_POSTER_MAX_WIDTH = 1200;
const DEFAULT_GALLERY_MAX_DIMENSION = 1600;
const DEFAULT_GALLERY_THUMBNAIL_MAX_DIMENSION = 400;
const DEFAULT_WEBP_QUALITY = 0.82;
const DEFAULT_THUMBNAIL_WEBP_QUALITY = 0.78;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(sharedCa.feedback.imageLoadError));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error(sharedCa.feedback.imageLoadError));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error(sharedCa.feedback.imageLoadError));
      }
    };
    reader.onerror = () => reject(new Error(sharedCa.feedback.imageLoadError));
    reader.readAsDataURL(file);
  });
}

async function loadDrawableImage(sourceFile: File, fallbackSize: number): Promise<DrawableImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(sourceFile);
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => bitmap.close(),
        };
      }
      bitmap.close();
    } catch {
      // Fallback to HTMLImageElement decoding paths below
    }
  }

  const objectUrl = URL.createObjectURL(sourceFile);
  try {
    const img = await loadImageElement(objectUrl);
    return {
      source: img,
      width: img.naturalWidth || img.width || fallbackSize,
      height: img.naturalHeight || img.height || fallbackSize,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
  }

  const dataUrl = await readFileAsDataUrl(sourceFile);
  const img = await loadImageElement(dataUrl);
  return {
    source: img,
    width: img.naturalWidth || img.width || fallbackSize,
    height: img.naturalHeight || img.height || fallbackSize,
    cleanup: () => {},
  };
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

  const mimeType = blob.type || 'image/webp';
  const ext = mimeType === 'image/png' ? 'png' : 'webp';
  const baseName = sourceName.replace(/\.[^.]+$/, '') || fallbackBaseName;
  const outputFile = new File([blob], `${baseName}.${ext}`, { type: mimeType });
  const previewUrl = URL.createObjectURL(outputFile);

  return { file: outputFile, previewUrl };
}

/**
 * Center-crops and resizes an image file to a square WebP on the client using Canvas.
 */
export async function optimizeAvatarToWebp(
  sourceFile: File,
  targetSize: number = DEFAULT_AVATAR_SIZE,
  quality: number = DEFAULT_WEBP_QUALITY,
): Promise<OptimizedImageResult> {
  const drawable = await loadDrawableImage(sourceFile, targetSize);

  try {
    const cropSide = Math.min(drawable.width, drawable.height);
    const sx = Math.floor((drawable.width - cropSide) / 2);
    const sy = Math.floor((drawable.height - cropSide) / 2);
    const outputSide = Math.min(targetSize, cropSide);

    const canvas = document.createElement('canvas');
    canvas.width = outputSide;
    canvas.height = outputSide;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error(sharedCa.feedback.imageCanvasError);
    }

    ctx.drawImage(drawable.source, sx, sy, cropSide, cropSide, 0, 0, outputSide, outputSide);

    return await canvasToWebpFile(canvas, sourceFile.name, 'avatar', quality);
  } finally {
    drawable.cleanup();
  }
}

async function renderDrawableProportionalToWebp(
  drawable: DrawableImage,
  sourceName: string,
  maxDimension: number,
  quality: number,
  fallbackBaseName: string,
): Promise<OptimizedImageResult> {
  const largestSide = Math.max(drawable.width, drawable.height);
  const scale = largestSide > maxDimension ? maxDimension / largestSide : 1;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(drawable.width * scale));
  canvas.height = Math.max(1, Math.round(drawable.height * scale));

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(sharedCa.feedback.imageCanvasError);

  ctx.drawImage(drawable.source, 0, 0, canvas.width, canvas.height);

  return await canvasToWebpFile(canvas, sourceName, fallbackBaseName, quality);
}

async function optimizeProportionalToWebp(
  sourceFile: File,
  maxDimension: number,
  quality: number,
  fallbackBaseName: string,
): Promise<OptimizedImageResult> {
  const drawable = await loadDrawableImage(sourceFile, maxDimension);

  try {
    return await renderDrawableProportionalToWebp(drawable, sourceFile.name, maxDimension, quality, fallbackBaseName);
  } finally {
    drawable.cleanup();
  }
}

/**
 * Resizes an event poster image proportionally and converts it to WebP on the client.
 */
export function optimizePosterToWebp(
  sourceFile: File,
  maxWidth: number = DEFAULT_POSTER_MAX_WIDTH,
  quality: number = DEFAULT_WEBP_QUALITY,
): Promise<OptimizedImageResult> {
  return optimizeProportionalToWebp(sourceFile, maxWidth, quality, 'poster');
}

/**
 * Resizes a gallery photo proportionally (1600px max) and generates a 400px WebP thumbnail from the same decode.
 */
export async function optimizeGalleryPhotoToWebp(
  sourceFile: File,
  maxDimension: number = DEFAULT_GALLERY_MAX_DIMENSION,
  quality: number = DEFAULT_WEBP_QUALITY,
): Promise<OptimizedGalleryPhotoResult> {
  const drawable = await loadDrawableImage(sourceFile, maxDimension);

  try {
    const main = await renderDrawableProportionalToWebp(drawable, sourceFile.name, maxDimension, quality, 'gallery');
    const thumb = await renderDrawableProportionalToWebp(
      drawable,
      `${sourceFile.name.replace(/\.[^.]+$/, '')}-thumb.webp`,
      DEFAULT_GALLERY_THUMBNAIL_MAX_DIMENSION,
      DEFAULT_THUMBNAIL_WEBP_QUALITY,
      'gallery-thumb',
    );
    URL.revokeObjectURL(thumb.previewUrl);

    return {
      file: main.file,
      previewUrl: main.previewUrl,
      thumbnailFile: thumb.file,
    };
  } finally {
    drawable.cleanup();
  }
}
