import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGallery } from '../useGallery';

describe('useGallery', () => {
  const { photos, availableYears, fetchPhotos, uploadPhoto, deletePhoto } = useGallery();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches gallery photos and available years with optional year filter', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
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
    });
    vi.stubGlobal('fetch', fetchMock);

    await fetchPhotos(2024);

    expect(fetchMock).toHaveBeenCalledWith('/api/gallery?year=2024', expect.anything());
    expect(photos.value).toHaveLength(1);
    expect(availableYears.value).toEqual([2025, 2024]);
  });

  it('uploads an image via FormData and prepends it when matching active year filter', async () => {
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
      .mockResolvedValueOnce({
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
      });
    vi.stubGlobal('fetch', fetchMock);

    await fetchPhotos();
    const file = new File(['webp'], 'photo.webp', { type: 'image/webp' });
    const thumb = new File(['thumb'], 'photo-thumb.webp', { type: 'image/webp' });
    const created = await uploadPhoto(file, thumb);

    expect(created.id).toBe(5);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/gallery');
    expect(fetchMock.mock.calls[1][1].method).toBe('POST');
    const submittedBody = fetchMock.mock.calls[1][1].body as FormData;
    expect(submittedBody).toBeInstanceOf(FormData);
    expect(submittedBody.get('image')).toBe(file);
    expect(submittedBody.get('thumbnail')).toBe(thumb);
    expect(photos.value[0].id).toBe(5);
    expect(availableYears.value).toEqual([2026, 2024]);
  });

  it('deletes a photo and updates local photos list and unfiltered available years', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: 7,
              image: '/storage/gallery/seven.webp',
              taken_at: '2025-05-10T12:00:00+00:00',
              year: 2025,
            },
            {
              id: 8,
              image: '/storage/gallery/eight.webp',
              taken_at: '2024-10-19T12:00:00+00:00',
              year: 2024,
            },
          ],
          available_years: [2025, 2024],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          message: 'Imatge eliminada correctament.',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await fetchPhotos();
    await deletePhoto(7);

    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/gallery/7',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(photos.value.map((p) => p.id)).toEqual([8]);
    expect(availableYears.value).toEqual([2024]);
  });
});
