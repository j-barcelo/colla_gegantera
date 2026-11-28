<script setup lang="ts">
import { useModalSystemBars } from '@/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/services/systemBars';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import { AppAlert, AppButton, AppInput, iconClose } from '@shared';
import type { UpdatePasswordData } from '@shared/types/auth';
import { validators } from '@shared/utils/validators';
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
  isSaving?: boolean;
  errorMessage?: string;
}

const { t } = useI18n();

const props = withDefaults(defineProps<Props>(), {
  isSaving: false,
  errorMessage: '',
});

useModalSystemBars(() => props.isOpen, 'change-password-modal', SYSTEM_BAR_THEMES.darkBars);

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  close: [];
  save: [data: UpdatePasswordData];
}>();

const oldPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const localError = ref('');

const validateOldPassword = (value: string) => validators.required(t('validation.currentPasswordRequired'))(value);
const validateNewPassword = (value: string) =>
  validators.required(t('validation.passwordRequired'))(value) ||
  validators.password(t('validation.passwordMinLength'))(value);
const validateConfirmPassword = (value: string) =>
  validators.passwordConfirmation(
    () => newPassword.value,
    t('validation.passwordConfirmRequired'),
    t('validation.passwordMismatch'),
  )(value);

const resetForm = (): void => {
  oldPassword.value = '';
  newPassword.value = '';
  confirmPassword.value = '';
  localError.value = '';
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
  localError.value = '';

  const oldErr = validateOldPassword(oldPassword.value);
  const newErr = validateNewPassword(newPassword.value);
  const confirmErr = validateConfirmPassword(confirmPassword.value);

  if (oldErr || newErr || confirmErr) {
    localError.value = oldErr || newErr || confirmErr || t('validation.reviewPasswordData');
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
    <ion-content class="c-change-password-modal__content">
      <div class="c-change-password-modal__inner">
        <header class="c-change-password-modal__header">
          <h2 id="password-modal-title" class="c-change-password-modal__title">{{ t('profile.modals.passwordTitle') }}</h2>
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
          <AppAlert v-if="localError || errorMessage" variant="danger">
            {{ localError || errorMessage }}
          </AppAlert>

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

          <div class="c-change-password-modal__actions">
            <AppButton
              type="button"
              variant="outline-light"
              data-testid="cancel-btn"
              :disabled="isSaving"
              @click="handleClose"
            >
              {{ t('common.cancel') }}
            </AppButton>
            <AppButton type="submit" variant="outline-primary" data-testid="save-btn" :disabled="isSaving">
              {{ isSaving ? t('profile.modals.saving') : t('profile.modals.savePassword') }}
            </AppButton>
          </div>
        </form>
      </div>
    </ion-content>
  </ion-modal>
</template>

<style lang="scss" src="./ChangePasswordModal.scss"></style>
