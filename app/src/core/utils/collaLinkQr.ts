import encodeQR from 'qr';
import decodeQR from 'qr/decode.js';

export interface CollaLinkQrPayload {
  api_url: string;
  code: string;
}

const MAX_DECODE_DIMENSION = 1280;

export function buildCollaLinkQrPayload(apiUrl: string, code: string): string {
  return JSON.stringify({
    api_url: apiUrl.trim(),
    code: code.trim(),
  });
}

export function buildCollaLinkQrDataUrl(apiUrl: string, code: string): string {
  const svg = encodeQR(buildCollaLinkQrPayload(apiUrl, code), 'svg', { border: 2 });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function readTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function parseCollaLinkQrPayload(raw: string): CollaLinkQrPayload | null {
  const candidate = parseJsonObject(raw);
  if (!candidate) return null;

  const apiUrl = readTrimmedString(candidate.api_url);
  const code = readTrimmedString(candidate.code);
  if (!apiUrl || !code) return null;

  return { api_url: apiUrl, code };
}

export function decodeQrFromImageData(width: number, height: number, data: Uint8ClampedArray): string | null {
  try {
    const decoded = decodeQR({ width, height, data });
    return decoded.trim() || null;
  } catch {
    return null;
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Failed to load QR image'));
    image.src = src;
  });
}

export async function decodeQrFromImageFile(file: File): Promise<string | null> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await loadImageElement(objectUrl);
    const scale = Math.min(1, MAX_DECODE_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight, 1));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;

    context.drawImage(image, 0, 0, width, height);
    const imageData = context.getImageData(0, 0, width, height);

    return decodeQrFromImageData(imageData.width, imageData.height, imageData.data);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
