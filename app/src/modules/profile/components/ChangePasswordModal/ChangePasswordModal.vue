<script setup lang="ts">
import ModalActionFooter from '@/core/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useErrorToast } from '@/core/composables/useErrorToast';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import type { UpdatePasswordData } from '@/modules/auth/types/auth';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import { AppInput, iconClose, t } from '@shared';
import { validators } from '@shared/forms/utils/validators';
import { ref, watch } from 'vue';

interface Props {
  isOpen: boolean;
  isSaving?: boolean;
  errorMessage?: string;
}


const props = withDefaults(defineProps<Props>(), {
  isSaving: false,
  errorMessage: '',
});

useModalSystemBars(() => props.isOpen, 'change-password-modal', SYSTEM_BAR_THEMES.profileBars);
const { showErrorToast } = useErrorToast(() => props.errorMessage);

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  close: [];
  save: [data: UpdatePasswordData];
}>();

const oldPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');

const validateOldPassword = validators.required(() => t('validation.currentPasswordRequired'));
const validateNewPasswordRequired = validators.required(() => t('validation.passwordRequired'));
const validateNewPasswordMinLength = validators.password(() => t('validation.passwordMinLength'));
const validateNewPassword = (value: string) =>
  validateNewPasswordRequired(value) || validateNewPasswordMinLength(value);
const validateConfirmPassword = validators.passwordConfirmation(
  () => newPassword.value,
  () => t('validation.passwordConfirmRequired'),
  () => t('validation.passwordMismatch'),
);

const resetForm = (): void => {
  oldPassword.value = '';
  newPassword.value = '';
  confirmPassword.value = '';
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) resetForm();
  },
  { immediate: true },
);

const handleClose = (): void => {
  resetForm();
  emit('update:isOpen', false);
  emit('close');
};

const handleSubmit = (): void => {
  const oldErr = validateOldPassword(oldPassword.value);
  const newErr = validateNewPassword(newPassword.value);
  const confirmErr = validateConfirmPassword(confirmPassword.value);

  if (oldErr || newErr || confirmErr) {
    showErrorToast(oldErr || newErr || confirmErr || t('validation.reviewPasswordData'));
    return;
  }

  emit('save', {
    current_password: oldPassword.value,
    password: newPassword.value,
    password_confirmation: confirmPassword.value,
  });
};
</script>

<template>
  <ion-modal :is-open="isOpen" class="c-change-password-modal" @did-dismiss="handleClose">
    <SafeAreaStrip position="top" variant="dark" />
    <ion-content class="c-change-password-modal__content">
      <div class="c-change-password-modal__inner">
        <header class="c-change-password-modal__header">
          <button
            type="button"
            class="c-change-password-modal__close"
            data-testid="close-modal-btn"
            :aria-label="t('common.close')"
            @click="handleClose"
          >
            <ion-icon :icon="iconClose" aria-hidden="true" />
          </button>
        </header>

        <form class="c-change-password-modal__form" @submit.prevent="handleSubmit">
          <div class="c-change-password-modal__fields">
            <h2 id="password-modal-title" class="c-change-password-modal__title">{{ t('profile.modals.passwordTitle') }}</h2>
            <AppInput
              id="modal-old-pass"
              v-model="oldPassword"
              type="password"
              name="current_password"
              autocomplete="current-password"
              :label="t('profile.passwordForm.currentPasswordLabel')"
              :placeholder="t('profile.passwordForm.currentPasswordPlaceholder')"
              :disabled="isSaving"
              :validator="validateOldPassword"
            />

            <AppInput
              id="modal-new-pass"
              v-model="newPassword"
              type="password"
              name="password"
              autocomplete="new-password"
              :label="t('profile.passwordForm.newPasswordLabel')"
              :placeholder="t('profile.passwordForm.newPasswordPlaceholder')"
              :disabled="isSaving"
              :validator="validateNewPassword"
            />

            <AppInput
              id="modal-confirm-pass"
              v-model="confirmPassword"
              type="password"
              name="password_confirmation"
              autocomplete="new-password"
              :label="t('profile.passwordForm.confirmPasswordLabel')"
              :placeholder="t('profile.passwordForm.confirmPasswordPlaceholder')"
              :disabled="isSaving"
              :validator="validateConfirmPassword"
            />
          </div>

          <ModalActionFooter
            :submit-label="isSaving ? t('profile.modals.saving') : t('profile.modals.savePassword')"
            :is-loading="isSaving"
            variant="dark"
            @cancel="handleClose"
          />
        </form>
      </div>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="light" />
  </ion-modal>
</template>

<style lang="scss" src="./ChangePasswordModal.scss"></style>
