import { computed, ref } from 'vue';
import { sharedCa } from '../../../locales/ca';
import type { GalleryListResponse, GalleryPhoto, GalleryUploadResponse } from '../types/gallery';
import { apiFetch } from '../../../core/utils/api';

const photos = ref<GalleryPhoto[]>([]);
const availableYears = ref<number[]>([]);
const isLoading = ref<boolean>(false);
const isUploading = ref<boolean>(false);
const isDeleting = ref<boolean>(false);
const galleryError = ref<string | null>(null);
let activeYearFilter: number | null = null;

async function fetchPhotos(year?: number): Promise<GalleryListResponse> {
  isLoading.value = true;
  galleryError.value = null;
  activeYearFilter = typeof year === 'number' ? year : null;

  try {
    const endpoint = typeof year === 'number' ? `/api/gallery?year=${year}` : '/api/gallery';
    const response = await apiFetch<GalleryListResponse>(endpoint);
    photos.value = response.data;
    availableYears.value = response.available_years;
    return response;
  } catch (err: unknown) {
    galleryError.value = err instanceof Error ? err.message : sharedCa.feedback.galleryFetchError;
    throw err;
  } finally {
    isLoading.value = false;
  }
}

function buildGalleryFormData(file: File, thumbnail?: File): FormData {
  const formData = new FormData();
  formData.append('image', file);
  if (thumbnail) {
    formData.append('thumbnail', thumbnail);
  }
  return formData;
}

function prependUploadedPhoto(created: GalleryPhoto): void {
  if (created.year && !availableYears.value.includes(created.year)) {
    availableYears.value = [...availableYears.value, created.year].sort((a, b) => b - a);
  }

  if (activeYearFilter === null || activeYearFilter === created.year) {
    photos.value = [created, ...photos.value];
  }
}

async function uploadPhoto(file: File, thumbnail?: File): Promise<GalleryPhoto> {
  isUploading.value = true;
  galleryError.value = null;

  try {
    const response = await apiFetch<GalleryUploadResponse>('/api/gallery', {
      method: 'POST',
      body: buildGalleryFormData(file, thumbnail),
    });

    prependUploadedPhoto(response.data);
    return response.data;
  } catch (err: unknown) {
    galleryError.value = err instanceof Error ? err.message : sharedCa.feedback.galleryUploadError;
    throw err;
  } finally {
    isUploading.value = false;
  }
}

async function deletePhoto(id: number): Promise<void> {
  isDeleting.value = true;
  galleryError.value = null;

  try {
    await apiFetch<{ message: string }>(`/api/gallery/${id}`, {
      method: 'DELETE',
    });

    photos.value = photos.value.filter((photo) => photo.id !== id);
    if (activeYearFilter === null) {
      availableYears.value = Array.from(new Set(photos.value.map((photo) => photo.year).filter(Boolean))).sort(
        (a, b) => b - a,
      );
    }
  } catch (err: unknown) {
    galleryError.value = err instanceof Error ? err.message : sharedCa.feedback.galleryDeleteError;
    throw err;
  } finally {
    isDeleting.value = false;
  }
}

export function useGallery() {
  return {
    photos: computed(() => photos.value),
    availableYears: computed(() => availableYears.value),
    isLoading: computed(() => isLoading.value),
    isUploading: computed(() => isUploading.value),
    isDeleting: computed(() => isDeleting.value),
    error: computed(() => galleryError.value),
    fetchPhotos,
    uploadPhoto,
    deletePhoto,
  };
}
