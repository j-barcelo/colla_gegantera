<script setup lang="ts">
import ModalActionFooter from '@/core/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { IonContent, IonIcon, IonModal, IonSpinner } from '@ionic/vue';
import {
  AppButton,
  extractApiError,
  iconClose,
  iconContentCopy,
  iconRefresh,
  useNotification,
  useTrustedCollas,
  type TrustedCollaInvitation,
} from '@shared';
import { ref, watch } from 'vue';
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
const { generateInvitation } = useTrustedCollas();
useModalSystemBars(() => props.isOpen, 'link-invitation-modal', SYSTEM_BAR_THEMES.profileBars);

const invitation = ref<TrustedCollaInvitation | null>(null);
const isGenerating = ref(false);
const errorMessage = ref('');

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

const copyTextFallback = (text: string): boolean => {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, text.length);

  try {
    return document.execCommand('copy');
  } finally {
    textarea.remove();
  }
};

const handleCopyCode = async (): Promise<void> => {
  if (!invitation.value) return;
  const code = invitation.value.formatted_code;

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code);
      notify({ variant: 'primary', message: t('adminUsers.linkedColles.copiedMessage') });
      return;
    }
  } catch {
    // Fall back to execCommand when Clipboard API is blocked (e.g. non-HTTPS local origin)
  }

  if (copyTextFallback(code)) {
    notify({ variant: 'primary', message: t('adminUsers.linkedColles.copiedMessage') });
    return;
  }

  notify({ variant: 'danger', message: t('adminUsers.linkedColles.genericError') });
};
</script>

<template>
  <ion-modal :is-open="isOpen" class="c-link-invitation-modal" @did-dismiss="handleClose">
    <SafeAreaStrip position="top" variant="primary" />

    <ion-content class="c-link-invitation-modal__content">
      <div class="c-link-invitation-modal__inner">
        <header class="c-link-invitation-modal__header">
          <h2 class="c-link-invitation-modal__title">{{ t('adminUsers.linkedColles.invitationModalTitle') }}</h2>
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

          <section class="c-link-invitation-modal__code-section">
            <div v-if="isGenerating" class="c-link-invitation-modal__loading">
              <ion-spinner name="crescent" />
              <span>{{ t('adminUsers.linkedColles.generatingCode') }}</span>
            </div>

            <div v-else-if="invitation" class="c-link-invitation-modal__code-block" data-testid="invitation-code-box">
              <p class="c-link-invitation-modal__code-label">{{ t('adminUsers.linkedColles.codeTitle') }}</p>

              <p class="c-link-invitation-modal__code" data-testid="invitation-code-value">
                {{ invitation.formatted_code }}
              </p>

              <AppButton
                type="button"
                variant="outline-light"
                class="c-link-invitation-modal__copy-btn"
                data-testid="copy-invitation-code-btn"
                @click="handleCopyCode"
              >
                <ion-icon :icon="iconContentCopy" aria-hidden="true" />
                <span>{{ t('adminUsers.linkedColles.copyCodeAction') }}</span>
              </AppButton>

              <p class="c-link-invitation-modal__url">{{ invitation.api_url }}</p>
              <p class="c-link-invitation-modal__hint">{{ t('adminUsers.linkedColles.codeHint') }}</p>
            </div>

            <div v-else-if="errorMessage" class="c-link-invitation-modal__error">
              <p>{{ errorMessage }}</p>
            </div>
          </section>
        </div>

        <ModalActionFooter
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
