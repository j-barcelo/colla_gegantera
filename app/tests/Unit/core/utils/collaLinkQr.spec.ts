import {
  buildCollaLinkQrDataUrl,
  buildCollaLinkQrPayload,
  decodeQrFromImageData,
  decodeQrFromImageFile,
  parseCollaLinkQrPayload,
} from '@/core/utils/collaLinkQr';
import decodeQR from 'qr/decode.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('qr/decode.js', () => ({
  default: vi.fn(),
}));

const mockedDecodeQR = vi.mocked(decodeQR);

describe('collaLinkQr', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    mockedDecodeQR.mockReset();
  });

  it('builds and parses a valid colla link QR payload', () => {
    const raw = buildCollaLinkQrPayload(' https://colla-a.cat ', ' K7M-4PX ');

    expect(parseCollaLinkQrPayload(raw)).toEqual({
      api_url: 'https://colla-a.cat',
      code: 'K7M-4PX',
    });
  });

  it('generates an SVG data URL for the QR code', () => {
    const dataUrl = buildCollaLinkQrDataUrl('https://colla-a.cat', 'K7M-4PX');

    expect(dataUrl.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(dataUrl)).toContain('<svg');
  });

  it('rejects malformed or incomplete QR payloads', () => {
    expect(parseCollaLinkQrPayload('not-json')).toBeNull();
    expect(parseCollaLinkQrPayload('null')).toBeNull();
    expect(parseCollaLinkQrPayload(JSON.stringify({ api_url: 'https://colla-a.cat' }))).toBeNull();
    expect(parseCollaLinkQrPayload(JSON.stringify({ api_url: '', code: 'K7M-4PX' }))).toBeNull();
    expect(parseCollaLinkQrPayload(JSON.stringify({ api_url: 123, code: 'K7M-4PX' }))).toBeNull();
  });

  it('decodes QR from image data and handles empty or throwing decoder', () => {
    const pixels = new Uint8ClampedArray(16);

    mockedDecodeQR.mockReturnValueOnce('  {"api_url":"https://a.cat","code":"AAA-111"}  ');
    expect(decodeQrFromImageData(2, 2, pixels)).toBe('{"api_url":"https://a.cat","code":"AAA-111"}');

    mockedDecodeQR.mockReturnValueOnce('   ');
    expect(decodeQrFromImageData(2, 2, pixels)).toBeNull();

    mockedDecodeQR.mockImplementationOnce(() => {
      throw new Error('No QR found');
    });
    expect(decodeQrFromImageData(2, 2, pixels)).toBeNull();
  });

  it('decodes QR from an image file and revokes object URL', async () => {
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qr-test');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    const drawImage = vi.fn();
    const getImageData = vi.fn().mockReturnValue({
      width: 1280,
      height: 640,
      data: new Uint8ClampedArray(16),
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage,
      getImageData,
    } as unknown as CanvasRenderingContext2D);

    class MockImage {
      naturalWidth = 2560;
      naturalHeight = 1280;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', MockImage);

    mockedDecodeQR.mockReturnValueOnce('decoded-from-file');

    const file = new File(['img'], 'qr.png', { type: 'image/png' });
    const result = await decodeQrFromImageFile(file);

    expect(result).toBe('decoded-from-file');
    expect(createUrlSpy).toHaveBeenCalledWith(file);
    expect(drawImage).toHaveBeenCalled();
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:qr-test');

    vi.unstubAllGlobals();
  });

  it('returns null when image file fails to load or canvas context is missing', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qr-err');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    class FailingImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('Image', FailingImage);

    const file = new File(['bad'], 'bad.png', { type: 'image/png' });
    expect(await decodeQrFromImageFile(file)).toBeNull();
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:qr-err');

    class OkImage {
      naturalWidth = 100;
      naturalHeight = 100;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', OkImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    expect(await decodeQrFromImageFile(file)).toBeNull();

    vi.unstubAllGlobals();
  });
});
