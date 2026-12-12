import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pickMultipleImages, pickSingleImage } from '@/core/services/imagePicker';

vi.mock('@capacitor/camera', () => ({
  Camera: {
    getPhoto: vi.fn(),
    pickImages: vi.fn(),
  },
  CameraResultType: { Uri: 'uri' },
  CameraSource: { Photos: 'PHOTOS' },
}));

describe('imagePicker service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('picks a single photo via Camera.getPhoto and converts webPath to File', async () => {
    vi.mocked(Camera.getPhoto).mockResolvedValueOnce({
      webPath: 'blob:http://localhost/picked-avatar',
      format: 'jpeg',
      saved: false,
    });

    const blob = new Blob(['jpeg-bytes'], { type: 'image/jpeg' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(blob) }));
    const revokeSpy = vi.fn();
    vi.stubGlobal('URL', { ...URL, revokeObjectURL: revokeSpy });

    const file = await pickSingleImage('avatar');

    expect(Camera.getPhoto).toHaveBeenCalledWith({
      source: CameraSource.Photos,
      resultType: CameraResultType.Uri,
      webUseInput: true,
      correctOrientation: true,
      quality: 95,
    });
    expect(file).toBeInstanceOf(File);
    expect(file?.name).toBe('avatar.jpg');
    expect(file?.type).toBe('image/jpeg');
    expect(revokeSpy).toHaveBeenCalledWith('blob:http://localhost/picked-avatar');
  });

  it('returns null when user cancels single photo selection', async () => {
    vi.mocked(Camera.getPhoto).mockRejectedValueOnce(new Error('User cancelled photos app'));

    await expect(pickSingleImage('avatar')).resolves.toBeNull();
  });

  it('picks multiple photos via Camera.pickImages and preserves blob MIME types', async () => {
    vi.mocked(Camera.pickImages).mockResolvedValueOnce({
      photos: [
        { webPath: 'https://localhost/_capacitor_file_/1.jpg', format: 'jpeg' },
        { webPath: 'blob:http://localhost/2.webp', format: 'jpeg' },
      ],
    });

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({ ok: true, blob: () => Promise.resolve(new Blob(['a'], { type: '' })) })
        .mockResolvedValueOnce({ ok: true, blob: () => Promise.resolve(new Blob(['b'], { type: 'image/webp' })) }),
    );
    const revokeSpy = vi.fn();
    vi.stubGlobal('URL', { ...URL, revokeObjectURL: revokeSpy });

    const files = await pickMultipleImages('gallery');

    expect(Camera.pickImages).toHaveBeenCalledWith({
      correctOrientation: true,
      quality: 95,
    });
    expect(files).toHaveLength(2);
    expect(files[0].name).toBe('gallery-1.jpg');
    expect(files[0].type).toBe('image/jpeg');
    expect(files[1].name).toBe('gallery-2.webp');
    expect(files[1].type).toBe('image/webp');
    expect(revokeSpy).toHaveBeenCalledTimes(1);
    expect(revokeSpy).toHaveBeenCalledWith('blob:http://localhost/2.webp');
  });

  it('returns empty array when user cancels multiple selection', async () => {
    vi.mocked(Camera.pickImages).mockRejectedValueOnce(new Error('User cancelled photos app'));

    await expect(pickMultipleImages('gallery')).resolves.toEqual([]);
  });
});
