import { afterEach, describe, expect, it, vi } from 'vitest';
import { optimizeGalleryPhotoToWebp } from '../image';

describe('image.ts optimization', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses createImageBitmap when available and generates 1600px photo and 400px thumbnail', async () => {
    const closeMock = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 3200, height: 1600, close: closeMock }));

    const createdCanvases: HTMLCanvasElement[] = [];
    const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation(() => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ({ drawImage: vi.fn() })),
        toBlob: vi.fn((cb: BlobCallback) => cb(new Blob(['webp'], { type: 'image/webp' }))),
      } as unknown as HTMLCanvasElement;
      createdCanvases.push(canvas);
      return canvas;
    });
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi
        .fn()
        .mockReturnValueOnce('blob:http://localhost/webp-main')
        .mockReturnValueOnce('blob:http://localhost/webp-thumb'),
      revokeObjectURL: vi.fn(),
    });

    const source = new File(['raw-img'], 'mobile-photo.jpg', { type: 'image/jpeg' });
    const result = await optimizeGalleryPhotoToWebp(source);

    expect(createElementSpy).toHaveBeenCalledWith('canvas');
    expect(createdCanvases).toHaveLength(2);
    expect(createdCanvases[0].width).toBe(1600);
    expect(createdCanvases[0].height).toBe(800);
    expect(createdCanvases[1].width).toBe(400);
    expect(createdCanvases[1].height).toBe(200);
    expect(closeMock).toHaveBeenCalled();
    expect(result.file.name).toBe('mobile-photo.webp');
    expect(result.file.type).toBe('image/webp');
    expect(result.thumbnailFile.name).toBe('mobile-photo-thumb.webp');
    expect(result.thumbnailFile.type).toBe('image/webp');
  });

  it('falls back to FileReader data URL if objectURL Image decode fails on mobile', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('bitmap decode unavailable')));

    const createdCanvases: HTMLCanvasElement[] = [];
    vi.spyOn(document, 'createElement').mockImplementation(() => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ({ drawImage: vi.fn() })),
        toBlob: vi.fn((cb: BlobCallback) => cb(new Blob(['webp'], { type: 'image/webp' }))),
      } as unknown as HTMLCanvasElement;
      createdCanvases.push(canvas);
      return canvas;
    });

    const createObjectURLMock = vi
      .fn()
      .mockReturnValueOnce('blob:http://localhost/broken-mobile')
      .mockReturnValueOnce('blob:http://localhost/webp-main')
      .mockReturnValueOnce('blob:http://localhost/webp-thumb');
    const revokeObjectURLMock = vi.fn();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: createObjectURLMock,
      revokeObjectURL: revokeObjectURLMock,
    });

    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      naturalWidth = 1000;
      naturalHeight = 2000;
      width = 1000;
      height = 2000;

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

    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:http://localhost/broken-mobile');
    expect(createdCanvases[0].width).toBe(800);
    expect(createdCanvases[0].height).toBe(1600);
    expect(createdCanvases[1].width).toBe(200);
    expect(createdCanvases[1].height).toBe(400);
    expect(result.file.name).toBe('portrait.webp');
    expect(result.thumbnailFile.name).toBe('portrait-thumb.webp');
  });
});
