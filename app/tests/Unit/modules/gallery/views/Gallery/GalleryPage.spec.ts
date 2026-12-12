import { pickMultipleImages } from '@/core/services/imagePicker';
import { alertController } from '@ionic/vue';
import { optimizeGalleryPhotoToWebp, useNotification, VALIDATION_MESSAGES } from '@shared';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, ref } from 'vue';
import { i18n } from '@/core/i18n';
import GalleryPage from '@/modules/gallery/views/Gallery/GalleryPage.vue';

vi.mock('@ionic/vue', async () => {
  const actual = await vi.importActual('@ionic/vue');
  const { onMounted } = await import('vue');
  return {
    ...actual,
    onIonViewWillEnter: vi.fn((callback: () => void) => {onMounted(callback);})
  };
});

vi.mock('@/core/services/imagePicker', () => ({
  pickMultipleImages: vi.fn(),
}));

vi.mock('@/core/composables/useModalSystemBars', () => ({
  useModalSystemBars: vi.fn((isOpen: () => boolean) => {
    isOpen();
  }),
}));

const authUserMock = ref<{ id: number; role: string } | null>({ id: 10, role: 'member' });
const photosMock = ref([
  {
    id: 1,
    image: '/storage/gallery/one.webp',
    thumbnail: '/storage/gallery/thumbnails/one-thumb.webp',
    taken_at: '2024-10-19T12:00:00Z',
    year: 2024,
    uploader: { id: 10, name: 'Maria', surname: 'Vila' },
  },
  {
    id: 2,
    image: '/storage/gallery/two.webp',
    taken_at: '2025-05-02T12:00:00Z',
    year: 2025,
    uploader: { id: 20, name: 'Joan', surname: 'Puig' },
  },
]);
const availableYearsMock = ref([2025, 2024]);
const isLoadingMock = ref(false);
const isUploadingMock = ref(false);
const fetchPhotosMock = vi.fn().mockResolvedValue({ data: photosMock.value, available_years: [2025, 2024] });
const uploadPhotoMock = vi.fn().mockResolvedValue({
  id: 3,
  image: '/storage/gallery/new.webp',
  taken_at: '2026-12-01T19:00:00Z',
  year: 2026,
  uploader: { id: 10, name: 'Maria', surname: 'Vila' },
});
const deletePhotoMock = vi.fn().mockResolvedValue(undefined);

vi.mock('@/modules/auth/composables/useAuth', () => ({
  useAuth: () => ({
    user: authUserMock,
    isAdmin: computed(() => authUserMock.value?.role === 'admin'),
  }),
}));

vi.mock('@shared', async () => {
  const actual = await vi.importActual<typeof import('@shared')>('@shared');
  return {
    ...actual,
    useGallery: () => ({
      photos: photosMock,
      availableYears: availableYearsMock,
      isLoading: isLoadingMock,
      isUploading: isUploadingMock,
      error: ref(null),
      fetchPhotos: fetchPhotosMock,
      uploadPhoto: uploadPhotoMock,
      deletePhoto: deletePhotoMock,
    }),
    optimizeGalleryPhotoToWebp: vi.fn().mockResolvedValue({
      file: new File(['webp'], 'optimized.webp', { type: 'image/webp' }),
      previewUrl: 'blob:http://localhost/optimized',
      thumbnailFile: new File(['thumb'], 'optimized-thumb.webp', { type: 'image/webp' }),
    }),
  };
});

describe('GalleryPage.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authUserMock.value = { id: 10, role: 'member' };
    useNotification().clearNotifications();
    vi.stubGlobal('URL', {
      ...URL,
      revokeObjectURL: vi.fn(),
    });
  });

  const mountGalleryPage = () =>
    mount(GalleryPage, {
      global: {
        plugins: [i18n],
        stubs: {
          'ion-page': { template: '<div><slot /></div>' },
          'ion-content': { template: '<main><slot /></main>' },
          'ion-modal': {
            props: ['isOpen'],
            template: '<div v-if="isOpen" data-testid="gallery-preview-modal"><slot /></div>',
          },
          'ion-icon': true,
          'ion-spinner': true,
          SafeAreaStrip: true,
        },
      },
    });

  it('fetches photos on mount and renders year filter, counter, and grouped grid', async () => {
    const wrapper = mountGalleryPage();
    await flushPromises();

    expect(fetchPhotosMock).toHaveBeenCalledWith(undefined);
    expect(wrapper.find('.c-gallery-page__title').text()).toBe('Galeria');
    expect(wrapper.find('.c-filter-dropdown').classes()).toContain('c-filter-dropdown--dark');
    expect(wrapper.find('[data-testid="gallery-counter"]').text()).toContain('2 imatges');
    expect(wrapper.findAll('[data-testid="gallery-photo-btn"]')).toHaveLength(2);
    const gridImgs = wrapper.findAll('.c-gallery-page__photo-img');
    expect(gridImgs[0].attributes('src')).toContain('/storage/gallery/thumbnails/one-thumb.webp');
    expect(gridImgs[1].attributes('src')).toContain('/storage/gallery/two.webp');

    const dayLabel = wrapper.find('.c-gallery-page__day-label');
    expect(dayLabel.element.tagName).toBe('P');
    expect(dayLabel.text()).not.toContain(',');
  });

  it('filters gallery photos only by year when selecting a year option', async () => {
    const wrapper = mountGalleryPage();
    await flushPromises();
    vi.clearAllMocks();

    await wrapper.find('.c-filter-dropdown__trigger').trigger('click');
    const optionIds = wrapper.findAll('.c-filter-dropdown__option').map((btn) => btn.attributes('data-filter-id'));
    expect(optionIds).toEqual(['2025', '2024', 'all']);

    await wrapper.find('button[data-filter-id="2024"]').trigger('click');
    await flushPromises();

    expect(fetchPhotosMock).toHaveBeenCalledWith(2024);
  });

  it('optimizes selected image to WebP before direct upload and rejects invalid files', async () => {
    const wrapper = mountGalleryPage();
    await flushPromises();

    const uploadBtn = wrapper.find('[data-testid="gallery-upload-btn"]');

    const invalidFile = new File(['text'], 'notes.txt', { type: 'text/plain' });
    vi.mocked(pickMultipleImages).mockResolvedValueOnce([invalidFile]);
    await uploadBtn.trigger('click');
    await flushPromises();

    expect(optimizeGalleryPhotoToWebp).not.toHaveBeenCalled();
    expect(useNotification().notifications.value).toContainEqual(
      expect.objectContaining({
        variant: 'danger',
        message: VALIDATION_MESSAGES.avatarInvalidType,
      }),
    );

    const validFile = new File(['raw-image'], 'cercavila.jpg', { type: 'image/jpeg' });
    vi.mocked(pickMultipleImages).mockResolvedValueOnce([validFile]);
    await uploadBtn.trigger('click');
    await flushPromises();

    expect(optimizeGalleryPhotoToWebp).toHaveBeenCalledWith(validFile);
    expect(uploadPhotoMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'image/webp', name: 'optimized.webp' }),
      expect.objectContaining({ type: 'image/webp', name: 'optimized-thumb.webp' }),
    );
    expect(useNotification().notifications.value).toContainEqual(
      expect.objectContaining({
        variant: 'primary',
        message: i18n.global.t('gallery.uploadSuccess'),
      }),
    );
  });

  it('supports selecting multiple images and uploads valid files sequentially', async () => {
    const wrapper = mountGalleryPage();
    await flushPromises();

    const firstFile = new File(['raw-1'], 'foto-1.jpg', { type: 'image/jpeg' });
    const invalidFile = new File(['text'], 'readme.txt', { type: 'text/plain' });
    const secondFile = new File(['raw-2'], 'foto-2.png', { type: 'image/png' });

    vi.mocked(pickMultipleImages).mockResolvedValueOnce([firstFile, invalidFile, secondFile]);
    await wrapper.find('[data-testid="gallery-upload-btn"]').trigger('click');
    await flushPromises();

    expect(pickMultipleImages).toHaveBeenCalledWith('gallery');
    expect(optimizeGalleryPhotoToWebp).toHaveBeenCalledTimes(2);
    expect(optimizeGalleryPhotoToWebp).toHaveBeenNthCalledWith(1, firstFile);
    expect(optimizeGalleryPhotoToWebp).toHaveBeenNthCalledWith(2, secondFile);
    expect(uploadPhotoMock).toHaveBeenCalledTimes(2);
    expect(useNotification().notifications.value).toContainEqual(
      expect.objectContaining({
        variant: 'primary',
        message: i18n.global.t('gallery.uploadMultipleSuccess', { count: 2 }),
      }),
    );
    expect(useNotification().notifications.value).toContainEqual(
      expect.objectContaining({
        variant: 'danger',
        message: VALIDATION_MESSAGES.avatarInvalidType,
      }),
    );
  });

  it('opens and closes photo preview modal with zoomable slides and updates date on swipe', async () => {
    const wrapper = mountGalleryPage();
    await flushPromises();

    const photoButtons = wrapper.findAll('[data-testid="gallery-photo-btn"]');
    await photoButtons[1].trigger('click');

    expect(wrapper.find('[data-testid="gallery-preview-modal"]').exists()).toBe(true);
    expect(wrapper.findAll('.swiper-zoom-container')).toHaveLength(2);
    expect(wrapper.find('.c-gallery-preview-modal__date').text()).toContain('2025');
    expect(wrapper.find('.c-gallery-preview-modal__date').text()).not.toContain('·');
    expect(wrapper.find('.c-gallery-preview-modal__date').text()).not.toContain(',');

    const swiper = wrapper.findComponent({ name: 'Swiper' });
    expect(swiper.props('initialSlide')).toBe(1);
    expect(swiper.props('zoom')).toEqual(expect.objectContaining({ maxRatio: 4 }));

    swiper.vm.$emit('slideChange', { activeIndex: 0 });
    await flushPromises();
    expect(wrapper.find('.c-gallery-preview-modal__date').text()).toContain('Octubre 2024');

    await wrapper.find('[data-testid="gallery-preview-close-btn"]').trigger('click');
    expect(wrapper.find('[data-testid="gallery-preview-modal"]').exists()).toBe(false);
  });

  it('shows 3-dots delete menu only to photo owner or admin and confirms deletion', async () => {
    const presentMock = vi.fn().mockResolvedValue(undefined);
    let capturedButtons: Array<{ role?: string; handler?: () => Promise<void> }> = [];
    vi.spyOn(alertController, 'create').mockImplementation(async (options) => {
      capturedButtons = (options.buttons as typeof capturedButtons) ?? [];
      return { present: presentMock } as unknown as HTMLIonAlertElement;
    });

    const wrapper = mountGalleryPage();
    await flushPromises();

    // Index 0 is 2024 (uploader 10 == current user), index 1 is 2025 (uploader 20 != current user)
    const photoButtons = wrapper.findAll('[data-testid="gallery-photo-btn"]');
    await photoButtons[1].trigger('click');
    expect(wrapper.find('[data-testid="gallery-preview-actions-btn"]').exists()).toBe(false);

    // Swipe to own photo (index 0)
    const swiper = wrapper.findComponent({ name: 'Swiper' });
    swiper.vm.$emit('slideChange', { activeIndex: 0 });
    await flushPromises();
    expect(wrapper.find('[data-testid="gallery-preview-actions-btn"]').exists()).toBe(true);

    await wrapper.find('[data-testid="gallery-preview-actions-btn"]').trigger('click');
    await wrapper.find('[data-testid="gallery-preview-delete-btn"]').trigger('click');
    await flushPromises();

    expect(presentMock).toHaveBeenCalled();
    const deleteButton = capturedButtons.find((btn) => btn.role === 'destructive');
    await deleteButton?.handler?.();
    await flushPromises();

    expect(deletePhotoMock).toHaveBeenCalledWith(1);
    expect(useNotification().notifications.value).toContainEqual(
      expect.objectContaining({
        variant: 'primary',
        message: i18n.global.t('gallery.deleteSuccess'),
      }),
    );

    // Admin sees 3-dots menu on any user's photo
    authUserMock.value = { id: 99, role: 'admin' };
    swiper.vm.$emit('slideChange', { activeIndex: 1 });
    await flushPromises();
    expect(wrapper.find('[data-testid="gallery-preview-actions-btn"]').exists()).toBe(true);
  });
});
