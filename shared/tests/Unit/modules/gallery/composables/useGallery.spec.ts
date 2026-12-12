import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sharedCa } from '../../../../../src/locales/ca';
import { useGallery } from '../../../../../src/modules/gallery/composables/useGallery';

describe('useGallery', () => {
  const { photos, availableYears, isLoading, isUploading, isDeleting, error, fetchPhotos, uploadPhoto, deletePhoto } =
    useGallery();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches gallery photos with and without year filter and tracks loading state', async () => {
    let loadingDuringRequest = false;
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => {
        loadingDuringRequest = isLoading.value;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: [
              {
                id: 2,
                image: '/storage/gallery/two.webp',
                taken_at: '2024-10-19T12:00:00+00:00',
                year: 2024,
              },
            ],
            available_years: [2025, 2024],
          }),
        };
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [],
          available_years: [2025, 2024],
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await fetchPhotos(2024);

    expect(loadingDuringRequest).toBe(true);
    expect(isLoading.value).toBe(false);
    expect(error.value).toBeNull();
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/gallery?year=2024', expect.anything());
    expect(photos.value).toHaveLength(1);
    expect(availableYears.value).toEqual([2025, 2024]);

    await fetchPhotos();
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/gallery', expect.anything());
    expect(isLoading.value).toBe(false);
  });

  it('sets galleryError and rethrows when fetchPhotos fails', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network down'))
      .mockRejectedValueOnce('raw fetch failure');
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchPhotos()).rejects.toThrow('Network down');
    expect(error.value).toBe('Network down');
    expect(isLoading.value).toBe(false);

    await expect(fetchPhotos()).rejects.toBe('raw fetch failure');
    expect(error.value).toBe(sharedCa.feedback.galleryFetchError);
    expect(isLoading.value).toBe(false);
  });

  it('uploads an image via FormData with optional thumbnail and updates years without duplicates', async () => {
    let uploadingDuringRequest = false;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [],
          available_years: [2024],
        }),
      })
      .mockImplementationOnce(async () => {
        uploadingDuringRequest = isUploading.value;
        return {
          ok: true,
          status: 201,
          json: async () => ({
            message: 'Imatge pujada correctament.',
            data: {
              id: 5,
              image: '/storage/gallery/new.webp',
              taken_at: '2026-12-01T20:00:00+00:00',
              year: 2026,
            },
          }),
        };
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          message: 'Imatge pujada correctament.',
          data: {
            id: 6,
            image: '/storage/gallery/existing-year.webp',
            taken_at: '2024-06-01T20:00:00+00:00',
            year: 2024,
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await fetchPhotos();
    const file = new File(['webp'], 'photo.webp', { type: 'image/webp' });
    const thumb = new File(['thumb'], 'photo-thumb.webp', { type: 'image/webp' });
    const created = await uploadPhoto(file, thumb);

    expect(uploadingDuringRequest).toBe(true);
    expect(isUploading.value).toBe(false);
    expect(created.id).toBe(5);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/gallery');
    expect(fetchMock.mock.calls[1][1].method).toBe('POST');
    const submittedBody = fetchMock.mock.calls[1][1].body as FormData;
    expect(submittedBody).toBeInstanceOf(FormData);
    expect(submittedBody.get('image')).toBe(file);
    expect(submittedBody.get('thumbnail')).toBe(thumb);
    expect(photos.value[0].id).toBe(5);
    expect(availableYears.value).toEqual([2026, 2024]);

    await uploadPhoto(file);
    const bodyWithoutThumb = fetchMock.mock.calls[2][1].body as FormData;
    expect(bodyWithoutThumb.get('image')).toBe(file);
    expect(bodyWithoutThumb.has('thumbnail')).toBe(false);
    expect(availableYears.value).toEqual([2026, 2024]);
    expect(isUploading.value).toBe(false);
  });

  it('respects active year filter when prepending uploaded photos', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: 10,
              image: '/storage/gallery/ten.webp',
              taken_at: '2024-05-01T12:00:00+00:00',
              year: 2024,
            },
          ],
          available_years: [2024],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          message: 'ok',
          data: {
            id: 11,
            image: '/storage/gallery/match.webp',
            taken_at: '2024-08-01T12:00:00+00:00',
            year: 2024,
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          message: 'ok',
          data: {
            id: 12,
            image: '/storage/gallery/other-year.webp',
            taken_at: '2026-08-01T12:00:00+00:00',
            year: 2026,
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await fetchPhotos(2024);

    const file = new File(['webp'], 'photo.webp', { type: 'image/webp' });
    await uploadPhoto(file);
    expect(photos.value.map((p) => p.id)).toEqual([11, 10]);

    await uploadPhoto(file);
    expect(photos.value.map((p) => p.id)).toEqual([11, 10]);
    expect(availableYears.value).toEqual([2026, 2024]);
  });

  it('sets galleryError and rethrows when uploadPhoto fails', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('Fitxer invàlid'))
      .mockRejectedValueOnce('raw upload failure');
    vi.stubGlobal('fetch', fetchMock);

    const file = new File(['webp'], 'photo.webp', { type: 'image/webp' });

    await expect(uploadPhoto(file)).rejects.toThrow('Fitxer invàlid');
    expect(error.value).toBe('Fitxer invàlid');
    expect(isUploading.value).toBe(false);

    await expect(uploadPhoto(file)).rejects.toBe('raw upload failure');
    expect(error.value).toBe(sharedCa.feedback.galleryUploadError);
    expect(isUploading.value).toBe(false);
  });

  it('deletes a photo and recalculates sorted, filtered available years when unfiltered', async () => {
    let deletingDuringRequest = false;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { id: 7, image: '/storage/gallery/seven.webp', taken_at: '2025-05-10T12:00:00+00:00', year: 2025 },
            { id: 8, image: '/storage/gallery/eight.webp', taken_at: '2024-10-19T12:00:00+00:00', year: 2024 },
            { id: 9, image: '/storage/gallery/nine.webp', taken_at: '2026-01-19T12:00:00+00:00', year: 2026 },
            { id: 10, image: '/storage/gallery/ten.webp', taken_at: '2023-03-10T12:00:00+00:00', year: 2023 },
            { id: 11, image: '/storage/gallery/noyear.webp', taken_at: '', year: 0 },
          ],
          available_years: [2026, 2025, 2024, 2023],
        }),
      })
      .mockImplementationOnce(async () => {
        deletingDuringRequest = isDeleting.value;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            message: 'Imatge eliminada correctament.',
          }),
        };
      });
    vi.stubGlobal('fetch', fetchMock);

    await fetchPhotos();
    await deletePhoto(7);

    expect(deletingDuringRequest).toBe(true);
    expect(isDeleting.value).toBe(false);
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/gallery/7',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(photos.value.map((p) => p.id)).toEqual([8, 9, 10, 11]);
    expect(availableYears.value).toEqual([2026, 2024, 2023]);
  });

  it('preserves availableYears when deleting a photo under an active year filter', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { id: 2, image: '/storage/gallery/two.webp', taken_at: '2024-10-19T12:00:00+00:00', year: 2024 },
          ],
          available_years: [2025, 2024],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ message: 'ok' }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await fetchPhotos(2024);
    await deletePhoto(2);

    expect(photos.value).toEqual([]);
    expect(availableYears.value).toEqual([2025, 2024]);
    expect(isDeleting.value).toBe(false);
  });

  it('sets galleryError and rethrows when deletePhoto fails', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('No trobada'))
      .mockRejectedValueOnce('raw delete failure');
    vi.stubGlobal('fetch', fetchMock);

    await expect(deletePhoto(99)).rejects.toThrow('No trobada');
    expect(error.value).toBe('No trobada');
    expect(isDeleting.value).toBe(false);

    await expect(deletePhoto(99)).rejects.toBe('raw delete failure');
    expect(error.value).toBe(sharedCa.feedback.galleryDeleteError);
    expect(isDeleting.value).toBe(false);
  });
});
