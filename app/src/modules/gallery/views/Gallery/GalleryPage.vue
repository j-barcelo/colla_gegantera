<script setup lang="ts">
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { pickMultipleImages } from '@/core/services/imagePicker';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { useAuth } from '@/modules/auth/composables/useAuth';
import { alertController, IonContent, IonIcon, IonModal, IonPage, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import {
  AppFilterDropdown,
  iconClose,
  iconDelete,
  iconMoreVert,
  optimizeGalleryPhotoToWebp,
  pathArrowCircleUp,
  resolveStorageUrl,
  useGallery,
  useNotification,
  validators,
  type GalleryPhoto,
  locale,
  t,
} from '@shared';
import 'swiper/css';
import 'swiper/css/zoom';
import { Keyboard, Zoom } from 'swiper/modules';
import type { Swiper as SwiperInstance } from 'swiper/types';
import { Swiper, SwiperSlide } from 'swiper/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';

interface GalleryDisplayPhoto {
  id: number;
  src: string;
  thumbnailSrc: string;
  dayLabel: string;
  fullDateLabel: string;
  monthLabel: string;
  year: number;
  dayKey: string;
  monthKey: string;
  uploaderId: number | null;
}

interface DayGroup {
  key: string;
  label: string;
  photos: GalleryDisplayPhoto[];
}

interface MonthGroup {
  key: string;
  monthLabel: string;
  year: number;
  days: DayGroup[];
}

const { notify } = useNotification();
const { user, isAdmin } = useAuth();
const { photos, availableYears, isLoading, isUploading, fetchPhotos, uploadPhoto, deletePhoto } = useGallery();
const validateGalleryFile = validators.galleryFile();

const previewStageRef = ref<HTMLElement | null>(null);
const previewSwiperRef = shallowRef<SwiperInstance | null>(null);
const activeYearFilter = ref<string>('all');
const activePreviewIndex = ref<number | null>(null);
const isPreviewActionsOpen = ref(false);
const stageRatio = ref<number | null>(null);
const photoRatios = ref<Record<number, number>>({});
const isPreparingUpload = ref(false);
const isBusyUploading = computed(() => isUploading.value || isPreparingUpload.value);
const previewModules = [Zoom, Keyboard];

const filterOptions = computed(() => [
  ...availableYears.value.map((year) => ({ id: String(year), label: String(year) })),
  { id: 'all', label: t('gallery.filters.all') },
]);

const monthFormatter = computed(() => new Intl.DateTimeFormat(locale.value, { month: 'long' }));
const dayFormatter = computed(
  () => new Intl.DateTimeFormat(locale.value, { weekday: 'short', day: 'numeric', month: 'short' }),
);
const fullDayFormatter = computed(
  () => new Intl.DateTimeFormat(locale.value, { weekday: 'short', day: 'numeric', month: 'long' }),
);

function capitalizeFirst(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
}

function formatDayLabel(date: Date): string {
  return dayFormatter.value.format(date).replace(/^([^,]+),\s*/, '$1 ');
}

function capitalizeMonthPart(value: string): string {
  const prefixMatch = /^(?:de\s+|d[’'])/i.exec(value);
  if (prefixMatch && prefixMatch[0].length < value.length) {
    const prefix = prefixMatch[0];
    return `${prefix}${capitalizeFirst(value.slice(prefix.length))}`;
  }
  return capitalizeFirst(value);
}

function formatFullDateLabel(date: Date, year: number): string {
  const parts = fullDayFormatter.value.formatToParts(date);
  const weekday = parts.find((part) => part.type === 'weekday')?.value.replace(/,$/, '') ?? '';
  const day = parts.find((part) => part.type === 'day')?.value ?? '';
  const monthPart = parts.find((part) => part.type === 'month')?.value ?? '';
  const month = capitalizeMonthPart(monthPart);

  return [weekday, day, month, String(year)].filter(Boolean).join(' ');
}

function buildPhotoDateFields(takenAt: string, fallbackYear: number) {
  const date = new Date(takenAt);
  if (Number.isNaN(date.getTime())) {
    return {
      year: fallbackYear,
      monthLabel: '',
      dayLabel: '',
      fullDateLabel: String(fallbackYear),
      monthKey: `${fallbackYear}-01`,
      dayKey: `${fallbackYear}-01-01`,
    };
  }

  const year = date.getFullYear();
  const monthIndex = String(date.getMonth() + 1).padStart(2, '0');
  const dayNumber = String(date.getDate()).padStart(2, '0');

  return {
    year,
    monthLabel: capitalizeFirst(monthFormatter.value.format(date)),
    dayLabel: formatDayLabel(date),
    fullDateLabel: formatFullDateLabel(date, year),
    monthKey: `${year}-${monthIndex}`,
    dayKey: `${year}-${monthIndex}-${dayNumber}`,
  };
}

function formatPhotoDisplay(photo: GalleryPhoto): GalleryDisplayPhoto {
  return {
    id: photo.id,
    src: resolveStorageUrl(photo.image) || '',
    thumbnailSrc: resolveStorageUrl(photo.thumbnail || photo.image) || '',
    ...buildPhotoDateFields(photo.taken_at, photo.year),
    uploaderId: photo.uploader?.id ?? null,
  };
}

const monthGroups = computed<MonthGroup[]>(() => {
  const monthsMap = new Map<string, MonthGroup>();

  for (const photo of photos.value) {
    const item = formatPhotoDisplay(photo);
    let monthGroup = monthsMap.get(item.monthKey);
    if (!monthGroup) {
      monthGroup = {
        key: item.monthKey,
        monthLabel: item.monthLabel,
        year: item.year,
        days: [],
      };
      monthsMap.set(item.monthKey, monthGroup);
    }

    let dayGroup = monthGroup.days.find((day) => day.key === item.dayKey);
    if (!dayGroup) {
      dayGroup = { key: item.dayKey, label: item.dayLabel, photos: [] };
      monthGroup.days.push(dayGroup);
    }
    dayGroup.photos.push(item);
  }

  return Array.from(monthsMap.values());
});

const orderedDisplayPhotos = computed<GalleryDisplayPhoto[]>(() =>
  monthGroups.value.flatMap((month) => month.days.flatMap((day) => day.photos)),
);

const activePreviewPhoto = computed<GalleryDisplayPhoto | null>(() => {
  if (activePreviewIndex.value === null) return null;
  return orderedDisplayPhotos.value[activePreviewIndex.value] ?? null;
});

const isPreviewOpen = computed(() => activePreviewPhoto.value !== null);

const canDeleteActivePhoto = computed(() => {
  const photo = activePreviewPhoto.value;
  if (!photo) return false;
  if (isAdmin.value) return true;
  return user.value !== null && photo.uploaderId === user.value.id;
});

useModalSystemBars(() => isPreviewOpen.value, 'gallery-photo-preview-modal', SYSTEM_BAR_THEMES.darkBars);

const emptyStateMessage = computed(() =>
  activeYearFilter.value === 'all' ? t('gallery.emptyState') : t('gallery.emptyFilterState'),
);

const loadPhotos = async (): Promise<void> => {
  try {
    const year = activeYearFilter.value === 'all' ? undefined : Number(activeYearFilter.value);
    await fetchPhotos(year);
  } catch (err: unknown) {
    notify({
      variant: 'danger',
      message: err instanceof Error ? err.message : t('gallery.loadError'),
    });
  }
};

watch(activeYearFilter, () => {
  void loadPhotos();
});

const updateStageRatio = (): void => {
  const stage = previewStageRef.value;
  if (!stage || stage.clientHeight === 0 || stage.clientWidth === 0) return;
  stageRatio.value = stage.clientWidth / stage.clientHeight;
};

onMounted(() => {
  window.addEventListener('resize', updateStageRatio);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateStageRatio);
});

onIonViewWillEnter(async () => {
  await loadPhotos();
});

const uploadSingleFile = async (file: File): Promise<{ ok: boolean; error?: string }> => {
  const validationError = validateGalleryFile(file);
  if (validationError) return { ok: false, error: validationError };

  try {
    const optimized = await optimizeGalleryPhotoToWebp(file);
    URL.revokeObjectURL(optimized.previewUrl);
    await uploadPhoto(optimized.file, optimized.thumbnailFile);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : t('gallery.uploadError') };
  }
};

const notifyUploadSummary = (uploadedCount: number, firstError: string | null): void => {
  if (uploadedCount === 1) {
    notify({ variant: 'primary', message: t('gallery.uploadSuccess') });
  } else if (uploadedCount > 1) {
    notify({
      variant: 'primary',
      message: t('gallery.uploadMultipleSuccess', { count: uploadedCount }),
    });
  }

  if (firstError) {
    notify({ variant: 'danger', message: firstError });
  }
};

const triggerUpload = async (): Promise<void> => {
  if (isBusyUploading.value) return;

  isPreparingUpload.value = true;

  try {
    const files = await pickMultipleImages('gallery');
    if (files.length === 0) return;

    const results = await Promise.all(files.map(uploadSingleFile));
    const uploadedCount = results.filter((result) => result.ok).length;
    const firstError = results.find((result) => result.error)?.error ?? null;

    notifyUploadSummary(uploadedCount, firstError);
  } catch (err: unknown) {
    notify({
      variant: 'danger',
      message: err instanceof Error ? err.message : t('gallery.uploadError'),
    });
  } finally {
    isPreparingUpload.value = false;
  }
};

const closePreviewActions = (): void => {
  isPreviewActionsOpen.value = false;
};

const togglePreviewActions = (): void => {
  isPreviewActionsOpen.value = !isPreviewActionsOpen.value;
};

const openPhotoPreview = (photo: GalleryDisplayPhoto): void => {
  closePreviewActions();
  const index = orderedDisplayPhotos.value.findIndex((item) => item.id === photo.id);
  activePreviewIndex.value = Math.max(index, 0);
};

const closePhotoPreview = (): void => {
  closePreviewActions();
  activePreviewIndex.value = null;
  previewSwiperRef.value = null;
};

const onPreviewPresented = (): void => {
  updateStageRatio();
  previewSwiperRef.value?.update();
};

const onPreviewSwiper = (swiper: SwiperInstance): void => {
  previewSwiperRef.value = swiper;
  updateStageRatio();
};

const onPreviewSlideChange = (swiper: SwiperInstance): void => {
  closePreviewActions();
  activePreviewIndex.value = swiper.activeIndex;
};

const executeDeletePhoto = async (photoId: number): Promise<void> => {
  try {
    await deletePhoto(photoId);

    if (orderedDisplayPhotos.value.length === 0) {
      closePhotoPreview();
    } else if (
      activePreviewIndex.value !== null &&
      activePreviewIndex.value >= orderedDisplayPhotos.value.length
    ) {
      activePreviewIndex.value = orderedDisplayPhotos.value.length - 1;
    }

    await nextTick();
    previewSwiperRef.value?.update();

    notify({
      variant: 'primary',
      message: t('gallery.deleteSuccess'),
    });
  } catch (err: unknown) {
    notify({
      variant: 'danger',
      message: err instanceof Error ? err.message : t('gallery.deleteError'),
    });
  }
};

const handleDeleteActivePhoto = async (): Promise<void> => {
  const target = activePreviewPhoto.value;
  if (!target || !canDeleteActivePhoto.value) return;

  closePreviewActions();

  const alert = await alertController.create({
    header: t('gallery.deleteConfirmHeader'),
    message: t('gallery.deleteConfirmMessage'),
    buttons: [
      { text: t('common.cancel'), role: 'cancel' },
      {
        text: t('common.delete'),
        role: 'destructive',
        handler: async () => executeDeletePhoto(target.id),
      },
    ],
  });

  await alert.present();
};

const onPreviewImageLoad = (photoId: number, event: Event): void => {
  updateStageRatio();
  const img = event.target as HTMLImageElement;
  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
    photoRatios.value = {
      ...photoRatios.value,
      [photoId]: img.naturalWidth / img.naturalHeight,
    };
  }
};

const getPreviewImageClass = (photoId: number): string[] => {
  const classes = ['c-gallery-preview-modal__img'];
  const ratio = photoRatios.value[photoId];
  if (!ratio || !stageRatio.value) return classes;

  classes.push(
    ratio >= stageRatio.value ? 'c-gallery-preview-modal__img--fit-width' : 'c-gallery-preview-modal__img--fit-height',
  );
  return classes;
};
</script>

<template>
  <ion-page class="c-gallery-page">
    <SafeAreaStrip position="top" variant="dark" />
    <header class="c-gallery-page__header">
      <div class="c-gallery-page__top">
        <h1 class="c-gallery-page__title">{{ t('gallery.title') }}</h1>

        <button
          type="button"
          class="c-gallery-page__upload-btn"
          data-testid="gallery-upload-btn"
          :aria-label="t('gallery.uploadAriaLabel')"
          :disabled="isBusyUploading"
          @click="triggerUpload"
        >
          <ion-spinner v-if="isBusyUploading" name="crescent" />
          <svg
            v-else
            class="c-gallery-page__upload-icon"
            viewBox="0 -960 960 960"
            fill="currentColor"
            aria-hidden="true"
          >
            <path :d="pathArrowCircleUp" />
          </svg>
        </button>
      </div>

      <div class="c-gallery-page__sub-bar">
        <AppFilterDropdown
          v-model="activeYearFilter"
          variant="dark"
          :options="filterOptions"
          :fallback-label="t('gallery.filters.all')"
          :aria-label="t('gallery.filterAriaLabel')"
        />

        <div class="c-gallery-page__counter" data-testid="gallery-counter">
          {{ photos.length }} {{ t('gallery.counterSuffix') }}
        </div>
      </div>
    </header>

    <ion-content class="c-gallery-page__content">
      <div class="c-gallery-page__timeline">
        <div v-if="isLoading && monthGroups.length === 0" class="c-gallery-page__loading">
          <ion-spinner name="crescent" />
        </div>

        <p v-else-if="monthGroups.length === 0" class="c-gallery-page__empty">{{ emptyStateMessage }}</p>

        <section
          v-for="month in monthGroups"
          v-else
          :key="month.key"
          class="c-gallery-page__month-group"
          :aria-label="`${month.monthLabel} ${month.year}`"
        >
          <h2 class="c-gallery-page__month-heading">
            <span class="c-gallery-page__month-name">{{ month.monthLabel }}</span>
            <span class="c-gallery-page__month-year">{{ month.year }}</span>
          </h2>

          <div v-for="day in month.days" :key="day.key" class="c-gallery-page__day-group">
            <p class="c-gallery-page__day-label">{{ day.label }}</p>

            <div class="c-gallery-page__grid">
              <button
                v-for="photo in day.photos"
                :key="photo.id"
                type="button"
                class="c-gallery-page__photo-btn"
                data-testid="gallery-photo-btn"
                :aria-label="t('gallery.mediaAlt', { date: day.label })"
                @click="openPhotoPreview(photo)"
              >
                <img
                  :src="photo.thumbnailSrc"
                  :alt="t('gallery.mediaAlt', { date: day.label })"
                  class="c-gallery-page__photo-img"
                  loading="lazy"
                />
              </button>
            </div>
          </div>
        </section>
      </div>
    </ion-content>

    <ion-modal
      :is-open="isPreviewOpen"
      class="c-gallery-preview-modal"
      @did-present="onPreviewPresented"
      @did-dismiss="closePhotoPreview"
    >
      <SafeAreaStrip position="top" variant="dark" />
      <ion-content :scroll-y="false" :scroll-x="false" class="c-gallery-preview-modal__content">
        <div v-if="activePreviewPhoto" class="c-gallery-preview-modal__inner">
          <header class="c-gallery-preview-modal__header">
            <span class="c-gallery-preview-modal__date">
              {{ activePreviewPhoto.fullDateLabel }}
            </span>

            <div class="c-gallery-preview-modal__header-actions">
              <div v-if="canDeleteActivePhoto" class="c-gallery-preview-modal__actions-wrap">
                <div
                  v-if="isPreviewActionsOpen"
                  class="c-gallery-preview-modal__menu-backdrop"
                  data-testid="gallery-preview-actions-backdrop"
                  @click="closePreviewActions"
                />

                <button
                  type="button"
                  class="c-gallery-preview-modal__more-btn"
                  data-testid="gallery-preview-actions-btn"
                  :aria-expanded="isPreviewActionsOpen"
                  :aria-label="t('gallery.previewActionsAriaLabel')"
                  @click="togglePreviewActions"
                >
                  <ion-icon :icon="iconMoreVert" aria-hidden="true" />
                </button>

                <div
                  v-if="isPreviewActionsOpen"
                  class="c-gallery-preview-modal__actions-menu"
                  role="menu"
                  data-testid="gallery-preview-actions-menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    class="c-gallery-preview-modal__action-item c-gallery-preview-modal__action-item--danger"
                    data-testid="gallery-preview-delete-btn"
                    @click="handleDeleteActivePhoto"
                  >
                    <ion-icon :icon="iconDelete" aria-hidden="true" />
                    <span>{{ t('common.delete') }}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                class="c-gallery-preview-modal__close-btn"
                data-testid="gallery-preview-close-btn"
                :aria-label="t('gallery.previewCloseAriaLabel')"
                @click="closePhotoPreview"
              >
                <ion-icon :icon="iconClose" aria-hidden="true" />
              </button>
            </div>
          </header>

          <div ref="previewStageRef" class="c-gallery-preview-modal__stage">
            <Swiper
              :modules="previewModules"
              :initial-slide="activePreviewIndex ?? 0"
              :space-between="16"
              :zoom="{ maxRatio: 4, minRatio: 1, toggle: true }"
              :keyboard="{ enabled: true }"
              :observer="true"
              :observe-parents="true"
              class="c-gallery-preview-modal__swiper"
              data-testid="gallery-preview-swiper"
              @swiper="onPreviewSwiper"
              @slide-change="onPreviewSlideChange"
            >
              <SwiperSlide v-for="media in orderedDisplayPhotos" :key="media.id">
                <div class="swiper-zoom-container">
                  <img
                    :src="media.src"
                    :alt="t('gallery.mediaAlt', { date: media.dayLabel })"
                    :class="getPreviewImageClass(media.id)"
                    loading="lazy"
                    @load="onPreviewImageLoad(media.id, $event)"
                  />
                </div>
              </SwiperSlide>
            </Swiper>
          </div>
        </div>
      </ion-content>
      <SafeAreaStrip position="bottom" variant="dark" />
    </ion-modal>
  </ion-page>
</template>

<style lang="scss" src="./GalleryPage.scss"></style>
