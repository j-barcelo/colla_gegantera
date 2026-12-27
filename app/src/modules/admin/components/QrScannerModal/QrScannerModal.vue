<script setup lang="ts">
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { pickSingleImage } from '@/core/services/imagePicker';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { decodeQrFromImageData, decodeQrFromImageFile } from '@/core/utils/collaLinkQr';
import { IonContent, IonIcon, IonModal, IonSpinner } from '@ionic/vue';
import { AppButton, iconClose, iconPhotoLibrary, useNotification } from '@shared';
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
}

const SCAN_INTERVAL_MS = 250;

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  scanned: [value: string];
}>();

const { t } = useI18n();
const { notify } = useNotification();
useModalSystemBars(() => props.isOpen, 'qr-scanner-modal', SYSTEM_BAR_THEMES.profileBars);

const videoRef = ref<HTMLVideoElement | null>(null);
const isStartingCamera = ref(false);
const isDecodingImage = ref(false);
const cameraError = ref('');

let activeStream: MediaStream | null = null;
let scanTimer: ReturnType<typeof setInterval> | null = null;
let scanCanvas: HTMLCanvasElement | null = null;

const stopCamera = (): void => {
  if (scanTimer !== null) {
    clearInterval(scanTimer);
    scanTimer = null;
  }

  if (activeStream) {
    activeStream.getTracks().forEach((track) => track.stop());
    activeStream = null;
  }

  if (videoRef.value) {
    videoRef.value.srcObject = null;
  }
};

const handleClose = (): void => {
  stopCamera();
  emit('update:isOpen', false);
};

const emitScannedValue = (value: string): void => {
  stopCamera();
  emit('scanned', value);
  emit('update:isOpen', false);
};

const isVideoReady = (video: HTMLVideoElement | null): video is HTMLVideoElement =>
  video !== null && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;

const getScanContext = (width: number, height: number): CanvasRenderingContext2D | null => {
  scanCanvas ??= document.createElement('canvas');
  if (scanCanvas.width !== width || scanCanvas.height !== height) {
    scanCanvas.width = width;
    scanCanvas.height = height;
  }

  return scanCanvas.getContext('2d', { willReadFrequently: true });
};

const scanCurrentFrame = (): void => {
  const video = videoRef.value;
  if (!isVideoReady(video)) return;

  const context = getScanContext(video.videoWidth, video.videoHeight);
  if (!context) return;

  context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
  const imageData = context.getImageData(0, 0, video.videoWidth, video.videoHeight);
  const decoded = decodeQrFromImageData(imageData.width, imageData.height, imageData.data);
  if (decoded) emitScannedValue(decoded);
};

const startCamera = async (): Promise<void> => {
  stopCamera();
  cameraError.value = '';

  if (!navigator.mediaDevices?.getUserMedia) {
    cameraError.value = t('adminUsers.linkedColles.scannerCameraError');
    return;
  }

  isStartingCamera.value = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });

    if (!props.isOpen) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    activeStream = stream;
    await nextTick();

    if (videoRef.value) {
      videoRef.value.srcObject = stream;
      await videoRef.value.play();
    }

    scanTimer = setInterval(scanCurrentFrame, SCAN_INTERVAL_MS);
  } catch {
    cameraError.value = t('adminUsers.linkedColles.scannerCameraError');
  } finally {
    isStartingCamera.value = false;
  }
};

const handlePickImage = async (): Promise<void> => {
  isDecodingImage.value = true;
  try {
    const file = await pickSingleImage('qr');
    if (!file) return;

    const decoded = await decodeQrFromImageFile(file);
    if (!decoded) {
      notify({ variant: 'danger', message: t('adminUsers.linkedColles.scannerNoQrFound') });
      return;
    }

    emitScannedValue(decoded);
  } catch {
    notify({ variant: 'danger', message: t('adminUsers.linkedColles.scannerNoQrFound') });
  } finally {
    isDecodingImage.value = false;
  }
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      void startCamera();
    } else {
      stopCamera();
      cameraError.value = '';
    }
  },
  { immediate: true },
);

onBeforeUnmount(stopCamera);
</script>

<template>
  <ion-modal :is-open="isOpen" class="c-qr-scanner-modal" @did-dismiss="handleClose">
    <SafeAreaStrip position="top" variant="dark" />

    <ion-content class="c-qr-scanner-modal__content">
      <div class="c-qr-scanner-modal__inner">
        <header class="c-qr-scanner-modal__header">
          <button
            type="button"
            class="c-qr-scanner-modal__close"
            data-testid="close-qr-scanner-btn"
            :aria-label="t('common.close')"
            @click="handleClose"
          >
            <ion-icon :icon="iconClose" aria-hidden="true" />
          </button>
        </header>

        <div class="c-qr-scanner-modal__body">
          <h2 class="c-qr-scanner-modal__title">{{ t('adminUsers.linkedColles.scannerTitle') }}</h2>
          <p class="c-qr-scanner-modal__hint">{{ t('adminUsers.linkedColles.scannerHint') }}</p>

          <div class="c-qr-scanner-modal__viewport">
            <video
              v-show="!cameraError"
              ref="videoRef"
              class="c-qr-scanner-modal__video"
              autoplay
              playsinline
              muted
            />

            <div v-if="!cameraError" class="c-qr-scanner-modal__reticle" aria-hidden="true" />

            <div v-if="isStartingCamera" class="c-qr-scanner-modal__overlay">
              <ion-spinner name="crescent" />
            </div>

            <div v-else-if="cameraError" class="c-qr-scanner-modal__overlay" data-testid="qr-camera-error">
              <p class="c-qr-scanner-modal__error">{{ cameraError }}</p>
            </div>
          </div>

          <div class="c-qr-scanner-modal__divider" aria-hidden="true">
            <span>{{ t('adminUsers.linkedColles.scanQrDivider') }}</span>
          </div>

          <AppButton
            type="button"
            variant="outline-light"
            class="c-qr-scanner-modal__gallery-btn"
            data-testid="qr-pick-image-btn"
            :disabled="isDecodingImage"
            @click="handlePickImage"
          >
            <ion-spinner v-if="isDecodingImage" name="crescent" />
            <ion-icon v-else :icon="iconPhotoLibrary" aria-hidden="true" />
            <span>{{ t('adminUsers.linkedColles.scannerPickImageAction') }}</span>
          </AppButton>
        </div>

        <footer class="c-qr-scanner-modal__footer">
          <button
            type="button"
            class="c-qr-scanner-modal__cancel-btn"
            data-testid="cancel-qr-scanner-btn"
            @click="handleClose"
          >
            {{ t('common.cancel') }}
          </button>
        </footer>
      </div>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="light" />
  </ion-modal>
</template>

<style lang="scss" src="./QrScannerModal.scss"></style>
