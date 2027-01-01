<script setup lang="ts">
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import { iconClose, iconDelete, iconMoreVert, t } from '@shared';
import 'swiper/css';
import 'swiper/css/zoom';
import { Keyboard, Zoom } from 'swiper/modules';
import type { Swiper as SwiperInstance } from 'swiper/types';
import { Swiper, SwiperSlide } from 'swiper/vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';

export interface GalleryPreviewPhoto {
  id: number;
  src: string;
  dayLabel: string;
  fullDateLabel: string;
}

interface Props {
  photos: GalleryPreviewPhoto[];
  activeIndex: number | null;
  canDelete: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  close: [];
  'slide-change': [index: number];
  delete: [];
}>();

const previewStageRef = ref<HTMLElement | null>(null);
const previewSwiperRef = shallowRef<SwiperInstance | null>(null);
const isActionsOpen = ref(false);
const stageRatio = ref<number | null>(null);
const photoRatios = ref<Record<number, number>>({});
const previewModules = [Zoom, Keyboard];

const activePhoto = computed<GalleryPreviewPhoto | null>(() => {
  if (props.activeIndex === null) return null;
  return props.photos[props.activeIndex] ?? null;
});

const isOpen = computed(() => activePhoto.value !== null);

useModalSystemBars(() => isOpen.value, 'gallery-photo-preview-modal', SYSTEM_BAR_THEMES.darkBars);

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

const closeActions = (): void => {
  isActionsOpen.value = false;
};

const toggleActions = (): void => {
  isActionsOpen.value = !isActionsOpen.value;
};

const handleClose = (): void => {
  closeActions();
  previewSwiperRef.value = null;
  emit('close');
};

const onPresented = (): void => {
  updateStageRatio();
  previewSwiperRef.value?.update();
};

const onSwiper = (swiper: SwiperInstance): void => {
  previewSwiperRef.value = swiper;
  updateStageRatio();
};

const onSlideChange = (swiper: SwiperInstance): void => {
  closeActions();
  emit('slide-change', swiper.activeIndex);
};

const handleDelete = (): void => {
  closeActions();
  emit('delete');
};

const onImageLoad = (photoId: number, event: Event): void => {
  updateStageRatio();
  const img = event.target as HTMLImageElement;
  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
    photoRatios.value = {
      ...photoRatios.value,
      [photoId]: img.naturalWidth / img.naturalHeight,
    };
  }
};

const getImageClass = (photoId: number): string[] => {
  const classes = ['c-gallery-preview-modal__img'];
  const ratio = photoRatios.value[photoId];
  if (!ratio || !stageRatio.value) return classes;

  classes.push(
    ratio >= stageRatio.value ? 'c-gallery-preview-modal__img--fit-width' : 'c-gallery-preview-modal__img--fit-height',
  );
  return classes;
};

defineExpose({
  updateSwiper: (): void => {
    previewSwiperRef.value?.update();
  },
});
</script>

<template>
  <ion-modal
    :is-open="isOpen"
    class="c-gallery-preview-modal"
    :aria-label="t('gallery.title')"
    @did-present="onPresented"
    @did-dismiss="handleClose"
  >
    <SafeAreaStrip position="top" variant="dark" />
    <ion-content :scroll-y="false" :scroll-x="false" class="c-gallery-preview-modal__content">
      <div v-if="activePhoto" class="c-gallery-preview-modal__inner">
        <header class="c-gallery-preview-modal__header">
          <time class="c-gallery-preview-modal__date">
            {{ activePhoto.fullDateLabel }}
          </time>

          <div class="c-gallery-preview-modal__header-actions">
            <div v-if="canDelete" class="c-gallery-preview-modal__actions-wrap">
              <div
                v-if="isActionsOpen"
                class="c-gallery-preview-modal__menu-backdrop"
                data-testid="gallery-preview-actions-backdrop"
                aria-hidden="true"
                @click="closeActions"
              />

              <button
                type="button"
                class="c-gallery-preview-modal__more-btn"
                data-testid="gallery-preview-actions-btn"
                :aria-expanded="isActionsOpen"
                aria-haspopup="menu"
                :aria-label="t('gallery.previewActionsAriaLabel')"
                @click="toggleActions"
              >
                <ion-icon :icon="iconMoreVert" aria-hidden="true" />
              </button>

              <div
                v-if="isActionsOpen"
                class="c-gallery-preview-modal__actions-menu"
                role="menu"
                :aria-label="t('gallery.previewActionsAriaLabel')"
                data-testid="gallery-preview-actions-menu"
              >
                <button
                  type="button"
                  role="menuitem"
                  class="c-gallery-preview-modal__action-item c-gallery-preview-modal__action-item--danger"
                  data-testid="gallery-preview-delete-btn"
                  @click="handleDelete"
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
              @click="handleClose"
            >
              <ion-icon :icon="iconClose" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div ref="previewStageRef" class="c-gallery-preview-modal__stage">
          <Swiper
            :modules="previewModules"
            :initial-slide="activeIndex ?? 0"
            :space-between="16"
            :zoom="{ maxRatio: 4, minRatio: 1, toggle: true }"
            :keyboard="{ enabled: true }"
            :observer="true"
            :observe-parents="true"
            class="c-gallery-preview-modal__swiper"
            data-testid="gallery-preview-swiper"
            @swiper="onSwiper"
            @slide-change="onSlideChange"
          >
            <SwiperSlide v-for="media in photos" :key="media.id">
              <div class="swiper-zoom-container">
                <img
                  :src="media.src"
                  :alt="t('gallery.mediaAlt', { date: media.dayLabel })"
                  :class="getImageClass(media.id)"
                  loading="lazy"
                  @load="onImageLoad(media.id, $event)"
                />
              </div>
            </SwiperSlide>
          </Swiper>
        </div>
      </div>
    </ion-content>
    <SafeAreaStrip position="bottom" variant="dark" />
  </ion-modal>
</template>

<style lang="scss" src="./GalleryPreviewModal.scss"></style>
