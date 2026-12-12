import { afterEach, describe, expect, it, vi } from 'vitest';
import { sharedCa } from '../../../../src/locales/ca';
import { optimizeAvatarToWebp, optimizeGalleryPhotoToWebp, optimizePosterToWebp } from '../../../../src/core/utils/image';

interface MockCanvasRecord {
  canvas: HTMLCanvasElement;
  drawImage: ReturnType<typeof vi.fn>;
  getContext: ReturnType<typeof vi.fn>;
  toBlob: ReturnType<typeof vi.fn>;
}

function setupCanvasMock(options?: {
  ctxNull?: boolean;
  blob?: Blob | null;
}): {
  createElementSpy: ReturnType<typeof vi.spyOn>;
  records: MockCanvasRecord[];
} {
  const records: MockCanvasRecord[] = [];
  const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation(() => {
    const drawImage = vi.fn();
    const getContext = vi.fn(() => (options?.ctxNull ? null : { drawImage }));
    const toBlob = vi.fn((cb: BlobCallback) => {
      const result = options && 'blob' in options ? options.blob ?? null : new Blob(['webp'], { type: 'image/webp' });
      cb(result);
    });
    const canvas = {
      width: 0,
      height: 0,
      getContext,
      toBlob,
    } as unknown as HTMLCanvasElement;
    records.push({ canvas, drawImage, getContext, toBlob });
    return canvas;
  });

  return { createElementSpy, records };
}

function stubUrlMocks(urls: string[]): {
  createObjectURL: ReturnType<typeof vi.fn>;
  revokeObjectURL: ReturnType<typeof vi.fn>;
} {
  const createObjectURL = vi.fn();
  for (const url of urls) {
    createObjectURL.mockReturnValueOnce(url);
  }
  const revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL,
    revokeObjectURL,
  });
  return { createObjectURL, revokeObjectURL };
}

describe('image.ts optimization', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('optimizeGalleryPhotoToWebp', () => {
    it('uses createImageBitmap when available and generates 1600px photo and 400px thumbnail', async () => {
      const closeMock = vi.fn();
      const bitmap = { width: 3200, height: 1600, close: closeMock };
      vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));

      const { createElementSpy, records } = setupCanvasMock();
      const { revokeObjectURL } = stubUrlMocks(['blob:http://localhost/webp-main', 'blob:http://localhost/webp-thumb']);

      const source = new File(['raw-img'], 'mobile.photo.2026.jpg', { type: 'image/jpeg' });
      const result = await optimizeGalleryPhotoToWebp(source);

      expect(createElementSpy).toHaveBeenCalledWith('canvas');
      expect(records).toHaveLength(2);
      expect(records[0].canvas.width).toBe(1600);
      expect(records[0].canvas.height).toBe(800);
      expect(records[0].getContext).toHaveBeenCalledWith('2d');
      expect(records[0].drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 1600, 800);
      expect(records[0].toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.82);

      expect(records[1].canvas.width).toBe(400);
      expect(records[1].canvas.height).toBe(200);
      expect(records[1].drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 400, 200);
      expect(records[1].toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.78);

      expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/webp-thumb');
      expect(closeMock).toHaveBeenCalled();
      expect(result.file.name).toBe('mobile.photo.2026.webp');
      expect(result.file.type).toBe('image/webp');
      expect(result.file.size).toBe(4);
      expect(result.previewUrl).toBe('blob:http://localhost/webp-main');
      expect(result.thumbnailFile.name).toBe('mobile.photo.2026-thumb.webp');
      expect(result.thumbnailFile.type).toBe('image/webp');
    });

    it('uses gallery fallback baseName when source filename has no base name', async () => {
      vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 800, height: 600, close: vi.fn() }));
      setupCanvasMock();
      stubUrlMocks(['blob:http://localhost/webp-main', 'blob:http://localhost/webp-thumb']);

      const source = new File(['raw-img'], '.jpg', { type: 'image/jpeg' });
      const result = await optimizeGalleryPhotoToWebp(source);

      expect(result.file.name).toBe('gallery.webp');
    });

    it('falls back to FileReader data URL if objectURL Image decode fails on mobile', async () => {
      vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('bitmap decode unavailable')));

      const { records } = setupCanvasMock();
      const { revokeObjectURL } = stubUrlMocks([
        'blob:http://localhost/broken-mobile',
        'blob:http://localhost/webp-main',
        'blob:http://localhost/webp-thumb',
      ]);

      class MockImage {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        naturalWidth = 1000;
        naturalHeight = 2000;
        width = 0;
        height = 0;

        set src(val: string) {
          queueMicrotask(() => {
            if (val.startsWith('blob:')) {
              this.onerror?.();
            } else {
              this.onload?.();
            }
          });
        }
      }
      vi.stubGlobal('Image', MockImage);

      const source = new File(['raw-img'], 'portrait.jpg', { type: 'image/jpeg' });
      const result = await optimizeGalleryPhotoToWebp(source);

      expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/broken-mobile');
      expect(records[0].canvas.width).toBe(800);
      expect(records[0].canvas.height).toBe(1600);
      expect(records[1].canvas.width).toBe(200);
      expect(records[1].canvas.height).toBe(400);
      expect(result.file.name).toBe('portrait.webp');
      expect(result.thumbnailFile.name).toBe('portrait-thumb.webp');
    });
  });

  describe('optimizeAvatarToWebp', () => {
    it('center-crops landscape image to square and resizes to targetSize', async () => {
      const closeMock = vi.fn();
      const bitmap = { width: 1200, height: 800, close: closeMock };
      vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));

      const { createElementSpy, records } = setupCanvasMock();
      stubUrlMocks(['blob:http://localhost/avatar']);

      const source = new File(['avatar-data'], 'user.profile.png', { type: 'image/png' });
      const result = await optimizeAvatarToWebp(source, 512, 0.9);

      expect(createElementSpy).toHaveBeenCalledWith('canvas');
      expect(records[0].canvas.width).toBe(512);
      expect(records[0].canvas.height).toBe(512);
      expect(records[0].getContext).toHaveBeenCalledWith('2d');
      expect(records[0].drawImage).toHaveBeenCalledWith(bitmap, 200, 0, 800, 800, 0, 0, 512, 512);
      expect(records[0].toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.9);
      expect(closeMock).toHaveBeenCalled();
      expect(result.file.name).toBe('user.profile.webp');
      expect(result.previewUrl).toBe('blob:http://localhost/avatar');
    });

    it('center-crops portrait image without upscaling when smaller than targetSize and uses fallback name', async () => {
      const closeMock = vi.fn();
      const bitmap = { width: 300, height: 500, close: closeMock };
      vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));

      const { records } = setupCanvasMock();
      stubUrlMocks(['blob:http://localhost/avatar-small']);

      const source = new File(['avatar-data'], '.png', { type: 'image/png' });
      const result = await optimizeAvatarToWebp(source);

      expect(records[0].canvas.width).toBe(300);
      expect(records[0].canvas.height).toBe(300);
      expect(records[0].drawImage).toHaveBeenCalledWith(bitmap, 0, 100, 300, 300, 0, 0, 300, 300);
      expect(closeMock).toHaveBeenCalled();
      expect(result.file.name).toBe('avatar.webp');
    });

    it('throws canvas error and cleans up drawable when 2d context is unavailable', async () => {
      const closeMock = vi.fn();
      vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 400, height: 400, close: closeMock }));
      setupCanvasMock({ ctxNull: true });

      const source = new File(['avatar'], 'avatar.jpg', { type: 'image/jpeg' });
      await expect(optimizeAvatarToWebp(source)).rejects.toThrow(sharedCa.feedback.imageCanvasError);
      expect(closeMock).toHaveBeenCalled();
    });
  });

  describe('optimizePosterToWebp', () => {
    it('does not upscale images smaller than maxWidth and cleans up drawable', async () => {
      const closeMock = vi.fn();
      const bitmap = { width: 800, height: 600, close: closeMock };
      vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));

      const { records } = setupCanvasMock();
      stubUrlMocks(['blob:http://localhost/poster']);

      const source = new File(['poster'], '.jpg', { type: 'image/jpeg' });
      const result = await optimizePosterToWebp(source);

      expect(records[0].canvas.width).toBe(800);
      expect(records[0].canvas.height).toBe(600);
      expect(records[0].drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 800, 600);
      expect(closeMock).toHaveBeenCalled();
      expect(result.file.name).toBe('poster.webp');
    });

    it('throws canvas error and cleans up drawable when proportional 2d context is unavailable', async () => {
      const closeMock = vi.fn();
      vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 1600, height: 900, close: closeMock }));
      setupCanvasMock({ ctxNull: true });

      const source = new File(['poster'], 'poster.jpg', { type: 'image/jpeg' });
      await expect(optimizePosterToWebp(source)).rejects.toThrow(sharedCa.feedback.imageCanvasError);
      expect(closeMock).toHaveBeenCalled();
    });
  });

  describe('decoding fallbacks and output formats', () => {
    it('falls back to objectURL Image when createImageBitmap is unavailable and revokes objectUrl on cleanup', async () => {
      vi.stubGlobal('createImageBitmap', undefined);
      const { records } = setupCanvasMock();
      const { revokeObjectURL } = stubUrlMocks(['blob:http://localhost/src-obj', 'blob:http://localhost/out-webp']);

      class MockImage {
        onload: (() => void) | null = null;
        naturalWidth = 900;
        naturalHeight = 600;
        width = 0;
        height = 0;

        set src(_val: string) {
          queueMicrotask(() => this.onload?.());
        }
      }
      vi.stubGlobal('Image', MockImage);

      const source = new File(['img'], 'event.jpg', { type: 'image/jpeg' });
      await optimizePosterToWebp(source, 1200);

      expect(records[0].canvas.width).toBe(900);
      expect(records[0].canvas.height).toBe(600);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/src-obj');
    });

    it('uses img.width/height or fallbackSize when naturalWidth/naturalHeight are 0', async () => {
      vi.stubGlobal('createImageBitmap', undefined);
      const { records } = setupCanvasMock();
      stubUrlMocks([
        'blob:http://localhost/src-1',
        'blob:http://localhost/out-1',
        'blob:http://localhost/src-2',
        'blob:http://localhost/out-2',
      ]);

      class MockWidthOnlyImage {
        onload: (() => void) | null = null;
        naturalWidth = 0;
        naturalHeight = 0;
        width = 500;
        height = 400;

        set src(_val: string) {
          queueMicrotask(() => this.onload?.());
        }
      }
      vi.stubGlobal('Image', MockWidthOnlyImage);

      await optimizePosterToWebp(new File(['a'], 'a.jpg'), 1200);
      expect(records[0].canvas.width).toBe(500);
      expect(records[0].canvas.height).toBe(400);

      class MockZeroSizeImage {
        onload: (() => void) | null = null;
        naturalWidth = 0;
        naturalHeight = 0;
        width = 0;
        height = 0;

        set src(_val: string) {
          queueMicrotask(() => this.onload?.());
        }
      }
      vi.stubGlobal('Image', MockZeroSizeImage);

      await optimizePosterToWebp(new File(['b'], 'b.jpg'), 1000);
      expect(records[1].canvas.width).toBe(1000);
      expect(records[1].canvas.height).toBe(1000);
    });

    it('closes zero-dimension ImageBitmap and falls back to Image', async () => {
      const closeZeroWidth = vi.fn();
      const closeZeroHeight = vi.fn();
      vi.stubGlobal(
        'createImageBitmap',
        vi
          .fn()
          .mockResolvedValueOnce({ width: 0, height: 100, close: closeZeroWidth })
          .mockResolvedValueOnce({ width: 100, height: 0, close: closeZeroHeight }),
      );

      const { records } = setupCanvasMock();
      const { revokeObjectURL } = stubUrlMocks([
        'blob:http://localhost/src-1',
        'blob:http://localhost/out-1',
        'blob:http://localhost/src-2',
        'blob:http://localhost/out-2',
      ]);

      class MockImage {
        onload: (() => void) | null = null;
        naturalWidth = 400;
        naturalHeight = 300;
        width = 400;
        height = 300;

        set src(_val: string) {
          queueMicrotask(() => this.onload?.());
        }
      }
      vi.stubGlobal('Image', MockImage);

      await optimizePosterToWebp(new File(['a'], 'a.jpg'));
      expect(closeZeroWidth).toHaveBeenCalled();
      expect(records[0].canvas.width).toBe(400);
      expect(records[0].canvas.height).toBe(300);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/src-1');

      await optimizePosterToWebp(new File(['b'], 'b.jpg'));
      expect(closeZeroHeight).toHaveBeenCalled();
      expect(records[1].canvas.width).toBe(400);
      expect(records[1].canvas.height).toBe(300);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/src-2');
    });

    it('rejects with imageLoadError when FileReader is undefined, returns non-string, or errors', async () => {
      vi.stubGlobal('createImageBitmap', undefined);
      stubUrlMocks(['blob:http://localhost/f1', 'blob:http://localhost/f2', 'blob:http://localhost/f3']);

      let imageAttempts = 0;
      class FailingImage {
        onerror: (() => void) | null = null;
        set src(_val: string) {
          imageAttempts += 1;
          queueMicrotask(() => this.onerror?.());
        }
      }
      vi.stubGlobal('Image', FailingImage);

      vi.stubGlobal('FileReader', undefined);
      await expect(optimizePosterToWebp(new File(['a'], 'a.jpg'))).rejects.toThrow(sharedCa.feedback.imageLoadError);
      expect(imageAttempts).toBe(1);

      imageAttempts = 0;
      class NonStringFileReader {
        result: ArrayBuffer | null = new ArrayBuffer(4);
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        readAsDataURL() {
          queueMicrotask(() => this.onload?.());
        }
      }
      vi.stubGlobal('FileReader', NonStringFileReader);
      await expect(optimizePosterToWebp(new File(['b'], 'b.jpg'))).rejects.toThrow(sharedCa.feedback.imageLoadError);
      expect(imageAttempts).toBe(1);

      class ErrorFileReader {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        readAsDataURL() {
          queueMicrotask(() => this.onerror?.());
        }
      }
      vi.stubGlobal('FileReader', ErrorFileReader);
      await expect(optimizePosterToWebp(new File(['c'], 'c.jpg'))).rejects.toThrow(sharedCa.feedback.imageLoadError);
    });

    it('handles null blob, empty blob MIME type, and image/png fallback', async () => {
      vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 400, height: 300, close: vi.fn() }));

      setupCanvasMock({ blob: null });
      await expect(optimizePosterToWebp(new File(['a'], 'a.jpg'))).rejects.toThrow(sharedCa.feedback.imageWebpError);

      vi.restoreAllMocks();
      vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 400, height: 300, close: vi.fn() }));
      setupCanvasMock({ blob: new Blob(['data'], { type: '' }) });
      stubUrlMocks(['blob:http://localhost/empty-mime']);
      const fallbackMime = await optimizePosterToWebp(new File(['a'], 'a.jpg'));
      expect(fallbackMime.file.type).toBe('image/webp');
      expect(fallbackMime.file.name).toBe('a.webp');

      vi.restoreAllMocks();
      vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 400, height: 300, close: vi.fn() }));
      setupCanvasMock({ blob: new Blob(['pngdata'], { type: 'image/png' }) });
      stubUrlMocks(['blob:http://localhost/png-out']);
      const pngResult = await optimizePosterToWebp(new File(['a'], 'a.jpg'));
      expect(pngResult.file.type).toBe('image/png');
      expect(pngResult.file.name).toBe('a.png');
    });
  });
});
