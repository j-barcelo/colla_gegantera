import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { sharedCa } from '@shared';

const FORMAT_MIME_MAP: Record<string, string> = {
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

const MIME_EXT_MAP: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function isPickerCancelledError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return err.message.toLowerCase().includes('cancel');
}

function buildFileFromBlob(blob: Blob, format: string | undefined, namePrefix: string): File {
  const normalizedFormat = (format || 'jpeg').toLowerCase();
  const mimeType = blob.type || FORMAT_MIME_MAP[normalizedFormat] || 'image/jpeg';
  const extension = MIME_EXT_MAP[mimeType] || (normalizedFormat === 'jpeg' ? 'jpg' : normalizedFormat);

  return new File([blob], `${namePrefix}.${extension}`, { type: mimeType });
}

async function photoUriToFile(
  webPath: string | undefined,
  format: string | undefined,
  namePrefix: string,
): Promise<File> {
  if (!webPath) {
    throw new Error(sharedCa.feedback.imageLoadError);
  }

  try {
    const response = await fetch(webPath);
    if (!response.ok) {
      throw new Error(sharedCa.feedback.imageLoadError);
    }

    const blob = await response.blob();
    return buildFileFromBlob(blob, format, namePrefix);
  } finally {
    if (webPath.startsWith('blob:')) {
      URL.revokeObjectURL(webPath);
    }
  }
}

/**
 * Pick a single image from the device photo library using Capacitor Camera (native & web/PWA).
 * Returns null if the user cancels selection.
 */
export async function pickSingleImage(namePrefix: string = 'image'): Promise<File | null> {
  try {
    const photo = await Camera.getPhoto({
      source: CameraSource.Photos,
      resultType: CameraResultType.Uri,
      webUseInput: true,
      correctOrientation: true,
      quality: 95,
    });

    return await photoUriToFile(photo.webPath, photo.format, namePrefix);
  } catch (err: unknown) {
    if (isPickerCancelledError(err)) return null;
    throw err instanceof Error ? err : new Error(sharedCa.feedback.imageLoadError);
  }
}

/**
 * Pick multiple images from the device photo library using Capacitor Camera (native & web/PWA).
 * Returns an empty array if the user cancels selection.
 */
export async function pickMultipleImages(namePrefix: string = 'gallery'): Promise<File[]> {
  try {
    const result = await Camera.pickImages({
      correctOrientation: true,
      quality: 95,
    });

    return await Promise.all(
      result.photos.map((picked, index) => photoUriToFile(picked.webPath, picked.format, `${namePrefix}-${index + 1}`)),
    );
  } catch (err: unknown) {
    if (isPickerCancelledError(err)) return [];
    throw err instanceof Error ? err : new Error(sharedCa.feedback.imageLoadError);
  }
}
