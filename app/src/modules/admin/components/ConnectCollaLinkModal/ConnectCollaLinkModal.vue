<script setup lang="ts">
import ModalActionFooter from '@/core/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { parseCollaLinkQrPayload } from '@/core/utils/collaLinkQr';
import QrScannerModal from '@/modules/admin/components/QrScannerModal/QrScannerModal.vue';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import {
  AppButton,
  AppInput,
  extractApiError,
  iconClose,
  iconEdit,
  iconQrCodeScanner,
  useNotification,
  useTrustedCollas,
  type TrustedCollaPreview,
} from '@shared';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
}>();

const { t } = useI18n();
const { notify } = useNotification();
const { previewTrustedColla, connectTrustedColla } = useTrustedCollas();
useModalSystemBars(() => props.isOpen, 'connect-colla-link-modal', SYSTEM_BAR_THEMES.profileBars);

const remoteUrl = ref('');
const remoteUrlError = ref('');
const isVerifyingUrl = ref(false);
const preview = ref<TrustedCollaPreview | null>(null);

const linkCode = ref('');
const linkCodeError = ref('');
const isConnecting = ref(false);
const isScannerOpen = ref(false);

const isBusy = computed(() => isVerifyingUrl.value || isConnecting.value);

const submitLabel = computed(() => {
  if (preview.value) {
    return isConnecting.value ? t('adminUsers.linkedColles.connecting') : t('adminUsers.linkedColles.connectAction');
  }

  return isVerifyingUrl.value ? t('adminUsers.linkedColles.verifyingUrl') : t('adminUsers.linkedColles.verifyUrlAction');
});

const resetForm = (): void => {
  remoteUrl.value = '';
  remoteUrlError.value = '';
  preview.value = null;
  linkCode.value = '';
  linkCodeError.value = '';
  isScannerOpen.value = false;
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) resetForm();
  },
  { immediate: true },
);

const handleClose = (): void => {
  emit('update:isOpen', false);
};

const handleChangeUrl = (): void => {
  preview.value = null;
  linkCode.value = '';
  linkCodeError.value = '';
};

const handleVerifyUrl = async (): Promise<void> => {
  const trimmed = remoteUrl.value.trim();
  if (!trimmed) {
    remoteUrlError.value = t('auth.colla.urlRequired');
    return;
  }

  isVerifyingUrl.value = true;
  remoteUrlError.value = '';
  try {
    preview.value = await previewTrustedColla(trimmed);
  } catch (err: unknown) {
    remoteUrlError.value = extractApiError(err, t('adminUsers.linkedColles.genericError'));
  } finally {
    isVerifyingUrl.value = false;
  }
};

const handleConnect = async (): Promise<void> => {
  if (!preview.value) return;

  const trimmedCode = linkCode.value.trim();
  if (!trimmedCode) {
    linkCodeError.value = t('validation.required');
    return;
  }

  isConnecting.value = true;
  linkCodeError.value = '';
  try {
    await connectTrustedColla(preview.value.api_url, trimmedCode);
    notify({ variant: 'primary', message: t('adminUsers.linkedColles.linkedSuccess') });
    handleClose();
  } catch (err: unknown) {
    const message = extractApiError(err, t('adminUsers.linkedColles.genericError'));
    linkCodeError.value = message;
    notify({ variant: 'danger', message });
  } finally {
    isConnecting.value = false;
  }
};

const handleQrScanned = async (rawValue: string): Promise<void> => {
  const parsed = parseCollaLinkQrPayload(rawValue);
  if (!parsed) {
    notify({ variant: 'danger', message: t('adminUsers.linkedColles.scannerInvalidQr') });
    return;
  }

  remoteUrl.value = parsed.api_url;
  linkCode.value = '';
  linkCodeError.value = '';
  await handleVerifyUrl();
  if (preview.value) linkCode.value = parsed.code;
};

const handleSubmit = (): void => {
  if (preview.value) {
    void handleConnect();
    return;
  }

  void handleVerifyUrl();
};
</script>

<template>
  <ion-modal :is-open="isOpen" :backdrop-dismiss="!isBusy" class="c-connect-colla-link-modal" @did-dismiss="handleClose">
    <SafeAreaStrip position="top" variant="primary" />

    <ion-content class="c-connect-colla-link-modal__content">
      <div class="c-connect-colla-link-modal__inner">
        <header class="c-connect-colla-link-modal__header">
          <button
            type="button"
            class="c-connect-colla-link-modal__close"
            data-testid="close-connect-colla-modal-btn"
            :aria-label="t('common.close')"
            :disabled="isBusy"
            @click="handleClose"
          >
            <ion-icon :icon="iconClose" aria-hidden="true" />
          </button>
        </header>

        <form class="c-connect-colla-link-modal__form" novalidate @submit.prevent="handleSubmit">
          <div class="c-connect-colla-link-modal__fields">
            <h2 class="c-connect-colla-link-modal__title">{{ t('adminUsers.linkedColles.connectModalTitle') }}</h2>

            <template v-if="!preview">
              <p class="c-connect-colla-link-modal__subtitle">{{ t('adminUsers.linkedColles.connectSubtitle') }}</p>

              <AppInput
                id="linked-colla-url"
                v-model="remoteUrl"
                v-model:error="remoteUrlError"
                type="url"
                name="remote_colla_url"
                inputmode="url"
                :label="t('adminUsers.linkedColles.urlLabel')"
                :placeholder="t('adminUsers.linkedColles.urlPlaceholder')"
                :disabled="isBusy"
              />

              <div class="c-connect-colla-link-modal__divider" aria-hidden="true">
                <span>{{ t('adminUsers.linkedColles.scanQrDivider') }}</span>
              </div>

              <AppButton
                type="button"
                variant="outline-light"
                class="c-connect-colla-link-modal__scan-btn"
                data-testid="open-qr-scanner-btn"
                :disabled="isBusy"
                @click="isScannerOpen = true"
              >
                <ion-icon :icon="iconQrCodeScanner" aria-hidden="true" />
                <span>{{ t('adminUsers.linkedColles.scanQrAction') }}</span>
              </AppButton>
            </template>

            <template v-else>
              <div class="c-connect-colla-link-modal__preview" data-testid="colla-preview-card">
                <div class="c-connect-colla-link-modal__preview-text">
                  <strong class="c-connect-colla-link-modal__preview-name">{{ preview.name }}</strong>
                  <span class="c-connect-colla-link-modal__preview-url">{{ preview.api_url }}</span>
                </div>

                <button
                  type="button"
                  class="c-connect-colla-link-modal__edit-btn"
                  :aria-label="t('adminUsers.linkedColles.changeUrlAction')"
                  :disabled="isBusy"
                  @click="handleChangeUrl"
                >
                  <ion-icon :icon="iconEdit" aria-hidden="true" />
                </button>
              </div>

              <p class="c-connect-colla-link-modal__subtitle">{{ t('adminUsers.linkedColles.connectCodeSubtitle') }}</p>

              <AppInput
                id="linked-colla-code"
                v-model="linkCode"
                v-model:error="linkCodeError"
                type="text"
                name="link_code"
                :label="t('adminUsers.linkedColles.codeLabel')"
                :placeholder="t('adminUsers.linkedColles.codePlaceholder')"
                :disabled="isBusy"
              />
            </template>
          </div>

          <ModalActionFooter
            :submit-label="submitLabel"
            :is-loading="isBusy"
            cancel-test-id="cancel-connect-colla-btn"
            :submit-test-id="preview ? 'connect-colla-btn' : 'preview-colla-btn'"
            @cancel="handleClose"
          />
        </form>
      </div>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="primary" />

    <QrScannerModal v-model:is-open="isScannerOpen" @scanned="handleQrScanned" />
  </ion-modal>
</template>

<style lang="scss" src="./ConnectCollaLinkModal.scss"></style>
