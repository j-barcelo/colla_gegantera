<script setup lang="ts">
import ModalActionFooter from '@/core/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { buildCollaLinkQrDataUrl } from '@/core/utils/collaLinkQr';
import { Share } from '@capacitor/share';
import { IonContent, IonIcon, IonModal, IonSpinner } from '@ionic/vue';
import {
  AppButton,
  extractApiError,
  iconClose,
  iconRefresh,
  iconShare,
  useNotification,
  useTrustedCollas,
  type TrustedCollaInvitation,
  t,
} from '@shared';
import { computed, ref, watch } from 'vue';

interface Props {
  isOpen: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
}>();

const { notify } = useNotification();
const { generateInvitation } = useTrustedCollas();
useModalSystemBars(() => props.isOpen, 'link-invitation-modal', SYSTEM_BAR_THEMES.profileBars);

const invitation = ref<TrustedCollaInvitation | null>(null);
const isGenerating = ref(false);
const errorMessage = ref('');
const shareMode = ref<'code' | 'qr'>('code');

const hasError = computed(() => !isGenerating.value && !invitation.value && Boolean(errorMessage.value));

const qrDataUrl = computed(() => {
  if (!invitation.value) return '';
  return buildCollaLinkQrDataUrl(invitation.value.api_url, invitation.value.formatted_code);
});

const loadInvitation = async (): Promise<void> => {
  isGenerating.value = true;
  errorMessage.value = '';
  try {
    invitation.value = await generateInvitation();
  } catch (err: unknown) {
    errorMessage.value = extractApiError(err, t('adminUsers.linkedColles.genericError'));
    notify({ variant: 'danger', message: errorMessage.value });
  } finally {
    isGenerating.value = false;
  }
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      shareMode.value = 'code';
      void loadInvitation();
    } else {
      invitation.value = null;
      errorMessage.value = '';
    }
  },
  { immediate: true },
);

const handleClose = (): void => {
  emit('update:isOpen', false);
};

const copyToClipboard = async (text: string): Promise<boolean> => {
  if (!navigator.clipboard?.writeText) return false;

  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

const isShareCancelled = (err: unknown): boolean => {
  if (!(err instanceof Error)) return false;
  return err.name === 'AbortError' || err.message.toLowerCase().includes('cancel');
};

const tryNativeShare = async (text: string): Promise<boolean> => {
  try {
    const { value: canShare } = await Share.canShare();
    if (!canShare) return false;

    await Share.share({
      title: t('adminUsers.linkedColles.invitationModalTitle'),
      text,
      dialogTitle: t('adminUsers.linkedColles.shareCodeAction'),
    });
    return true;
  } catch (err: unknown) {
    return isShareCancelled(err);
  }
};

const handleShareCode = async (): Promise<void> => {
  if (!invitation.value) return;

  const shareText = t('adminUsers.linkedColles.shareCodeText', {
    url: invitation.value.api_url,
    code: invitation.value.formatted_code,
  });

  if (await tryNativeShare(shareText)) return;

  if (await copyToClipboard(shareText)) {
    notify({ variant: 'primary', message: t('adminUsers.linkedColles.copiedMessage') });
    return;
  }

  notify({ variant: 'danger', message: t('adminUsers.linkedColles.genericError') });
};
</script>

<template>
  <ion-modal
    :is-open="isOpen"
    class="c-link-invitation-modal"
    aria-labelledby="link-invitation-modal-title"
    @did-dismiss="handleClose"
  >
    <SafeAreaStrip position="top" variant="primary" />

    <ion-content class="c-link-invitation-modal__content">
      <div class="c-link-invitation-modal__inner">
        <header class="c-link-invitation-modal__header">
          <h2 id="link-invitation-modal-title" class="c-link-invitation-modal__title">
            {{ t('adminUsers.linkedColles.invitationModalTitle') }}
          </h2>
          <button
            type="button"
            class="c-link-invitation-modal__close"
            data-testid="close-invitation-modal-btn"
            :aria-label="t('common.close')"
            @click="handleClose"
          >
            <ion-icon :icon="iconClose" aria-hidden="true" />
          </button>
        </header>

        <div class="c-link-invitation-modal__body">
          <section class="c-link-invitation-modal__instructions">
            <h3 class="c-link-invitation-modal__instructions-title">
              {{ t('adminUsers.linkedColles.instructionsTitle') }}
            </h3>
            <ol class="c-link-invitation-modal__steps">
              <li>{{ t('adminUsers.linkedColles.instructionStep1') }}</li>
              <li>{{ t('adminUsers.linkedColles.instructionStep2') }}</li>
              <li>{{ t('adminUsers.linkedColles.instructionStep3') }}</li>
            </ol>
          </section>

          <div
            v-if="!hasError"
            class="c-link-invitation-modal__tabs"
            role="tablist"
            :aria-label="t('adminUsers.linkedColles.shareModeAriaLabel')"
          >
            <button
              id="invitation-tab-code"
              type="button"
              role="tab"
              class="c-link-invitation-modal__tab"
              :class="{ 'c-link-invitation-modal__tab--active': shareMode === 'code' }"
              :aria-selected="shareMode === 'code'"
              aria-controls="invitation-panel-code"
              data-testid="invitation-tab-code"
              @click="shareMode = 'code'"
            >
              {{ t('adminUsers.linkedColles.tabCode') }}
            </button>
            <button
              id="invitation-tab-qr"
              type="button"
              role="tab"
              class="c-link-invitation-modal__tab"
              :class="{ 'c-link-invitation-modal__tab--active': shareMode === 'qr' }"
              :aria-selected="shareMode === 'qr'"
              aria-controls="invitation-panel-qr"
              data-testid="invitation-tab-qr"
              @click="shareMode = 'qr'"
            >
              {{ t('adminUsers.linkedColles.tabQr') }}
            </button>
          </div>

          <section class="c-link-invitation-modal__code-section" data-testid="invitation-code-box">
            <p v-if="hasError" class="c-link-invitation-modal__error">{{ errorMessage }}</p>

            <template v-else>
              <div class="c-link-invitation-modal__panels">
                <div
                  id="invitation-panel-code"
                  role="tabpanel"
                  aria-labelledby="invitation-tab-code"
                  class="c-link-invitation-modal__panel c-link-invitation-modal__panel--code"
                  :class="{ 'c-link-invitation-modal__panel--inactive': shareMode !== 'code' }"
                  data-testid="invitation-panel-code"
                >
                  <p class="c-link-invitation-modal__code-label">{{ t('adminUsers.linkedColles.codeTitle') }}</p>

                  <div v-if="isGenerating || !invitation" class="c-link-invitation-modal__code-spinner">
                    <ion-spinner name="crescent" />
                  </div>

                  <p v-else class="c-link-invitation-modal__code" data-testid="invitation-code-value">
                    {{ invitation.formatted_code }}
                  </p>

                  <AppButton
                    type="button"
                    variant="outline-light"
                    class="c-link-invitation-modal__share-btn"
                    data-testid="share-invitation-code-btn"
                    :disabled="isGenerating || !invitation"
                    @click="handleShareCode"
                  >
                    <ion-icon :icon="iconShare" aria-hidden="true" />
                    <span>{{ t('adminUsers.linkedColles.shareCodeAction') }}</span>
                  </AppButton>

                  <p v-if="invitation" class="c-link-invitation-modal__url">{{ invitation.api_url }}</p>
                </div>

                <div class="c-link-invitation-modal__divider" aria-hidden="true">
                  <span>{{ t('common.or') }}</span>
                </div>

                <div
                  id="invitation-panel-qr"
                  role="tabpanel"
                  aria-labelledby="invitation-tab-qr"
                  class="c-link-invitation-modal__panel c-link-invitation-modal__panel--qr"
                  :class="{ 'c-link-invitation-modal__panel--inactive': shareMode !== 'qr' }"
                  data-testid="invitation-panel-qr"
                >
                  <p class="c-link-invitation-modal__code-label">{{ t('adminUsers.linkedColles.qrTitle') }}</p>

                  <div class="c-link-invitation-modal__qr-frame">
                    <ion-spinner
                      v-if="isGenerating || !invitation"
                      name="crescent"
                      class="c-link-invitation-modal__qr-spinner"
                    />
                    <img
                      v-else
                      :src="qrDataUrl"
                      :alt="t('adminUsers.linkedColles.qrAlt')"
                      class="c-link-invitation-modal__qr-image"
                      data-testid="invitation-qr-image"
                    />
                  </div>
                </div>
              </div>

              <p class="c-link-invitation-modal__hint">{{ t('adminUsers.linkedColles.codeHint') }}</p>
            </template>
          </section>
        </div>

        <ModalActionFooter
          layout="wide"
          submit-type="button"
          :submit-icon="iconRefresh"
          :submit-label="
            isGenerating
              ? t('adminUsers.linkedColles.generatingCode')
              : t('adminUsers.linkedColles.refreshCodeAction')
          "
          :is-loading="isGenerating"
          cancel-test-id="cancel-invitation-btn"
          submit-test-id="regenerate-invitation-btn"
          @cancel="handleClose"
          @submit="loadInvitation"
        />
      </div>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="primary" />
  </ion-modal>
</template>

<style lang="scss" src="./LinkInvitationModal.scss"></style>
