<script setup lang="ts">
import ModalActionFooter from '@/core/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useErrorToast } from '@/core/composables/useErrorToast';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import { AppInput, iconClose, pathCall, pathLocationOn } from '@shared';
import type { UpdateProfileData, User } from '@/modules/auth/types/auth';
import { validators } from '@shared/forms/utils/validators';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
  user?: User | null;
  isSaving?: boolean;
  errorMessage?: string;
  title?: string;
}

const { t } = useI18n();

const props = withDefaults(defineProps<Props>(), {
  user: null,
  isSaving: false,
  errorMessage: '',
  title: '',
});

const modalTitle = computed(() => props.title || t('profile.modals.editTitle'));
useModalSystemBars(() => props.isOpen, 'edit-user-modal', SYSTEM_BAR_THEMES.profileBars);
const { showErrorToast } = useErrorToast(() => props.errorMessage);

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  close: [];
  save: [data: UpdateProfileData];
}>();

interface FormFields {
  name: string;
  surname: string;
  email: string;
  phone: string;
  address: string;
}

const formData = ref<FormFields>({
  name: '',
  surname: '',
  email: '',
  phone: '',
  address: '',
});

const validateName = (value: string) => validators.required(t('validation.nameRequired'))(value);
const validateSurname = (value: string) => validators.required(t('validation.surnameRequired'))(value);
const validateEmail = (value: string) =>
  validators.email(t('validation.emailRequired'), t('validation.emailInvalid'))(value);
const validatePhone = (value: string) => validators.phone(t('validation.phoneInvalid'))(value);

const initFormData = (): void => {
  if (!props.user) {
    formData.value = { name: '', surname: '', email: '', phone: '', address: '' };
    return;
  }

  formData.value = {
    name: props.user.name || '',
    surname: props.user.surname || '',
    email: props.user.email || '',
    phone: props.user.phone || '',
    address: props.user.address || '',
  };
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) initFormData();
  },
  { immediate: true },
);

watch(
  () => props.user,
  () => {
    if (props.isOpen) initFormData();
  },
);

const handleClose = (): void => {
  emit('update:isOpen', false);
  emit('close');
};

const validateOptionalText = (
  value: string,
  isOptional: boolean,
  validator: (val: string) => string,
): string | null => {
  if (isOptional && !value.trim()) return null;
  return validator(value) || null;
};

const getFirstValidationError = (): string | null => {
  const isPending = Boolean(props.user?.is_pending);
  const errors = [
    validateOptionalText(formData.value.name, isPending, validateName),
    validateOptionalText(formData.value.surname, isPending, validateSurname),
    validateEmail(formData.value.email),
    formData.value.phone ? validatePhone(formData.value.phone) : null,
  ];
  return errors.find(Boolean) ?? null;
};

const handleSubmit = (): void => {
  const validationError = getFirstValidationError();
  if (validationError) {
    showErrorToast(validationError);
    return;
  }

  emit('save', {
    name: formData.value.name.trim(),
    surname: formData.value.surname.trim(),
    email: formData.value.email.trim(),
    phone: formData.value.phone.trim() || null,
    address: formData.value.address.trim() || null,
  });
};
</script>

<template>
  <ion-modal :is-open="isOpen" class="c-edit-user-modal" @did-dismiss="handleClose">
    <ion-content class="c-edit-user-modal__content">
      <div class="c-edit-user-modal__inner">
        <header class="c-edit-user-modal__header">
          <button
            type="button"
            class="c-edit-user-modal__close"
            data-testid="close-modal-btn"
            :aria-label="t('common.close')"
            @click="handleClose"
          >
            <ion-icon :icon="iconClose" aria-hidden="true" />
          </button>
        </header>

        <form class="c-edit-user-modal__form" @submit.prevent="handleSubmit">
          <div class="c-edit-user-modal__fields">
            <h2 id="edit-user-title" class="c-edit-user-modal__title">{{ modalTitle }}</h2>
            <AppInput
              id="edit-user-name"
              v-model="formData.name"
              type="text"
              name="name"
              :label="t('profile.details.name')"
              :placeholder="t('profile.details.name')"
              :disabled="isSaving"
              :validator="validateName"
            />

            <AppInput
              id="edit-user-surname"
              v-model="formData.surname"
              type="text"
              name="surname"
              :label="t('profile.details.surname')"
              :placeholder="t('profile.details.surname')"
              :disabled="isSaving"
              :validator="validateSurname"
            />

            <AppInput
              id="edit-user-email"
              v-model="formData.email"
              type="email"
              name="email"
              autocomplete="email"
              :label="t('profile.details.email')"
              :placeholder="t('profile.details.email')"
              :disabled="isSaving"
              :validator="validateEmail"
            />

            <AppInput
              id="edit-user-phone"
              v-model="formData.phone"
              type="tel"
              name="phone"
              autocomplete="tel"
              :icon="pathCall"
              :label="t('profile.details.phone')"
              :placeholder="t('profile.details.phone')"
              :disabled="isSaving"
              :validator="validatePhone"
            />

            <AppInput
              id="edit-user-address"
              v-model="formData.address"
              type="text"
              name="address"
              :icon="pathLocationOn"
              :label="t('profile.details.address')"
              :placeholder="t('profile.details.address')"
              :disabled="isSaving"
            />
          </div>

          <ModalActionFooter
            :submit-label="isSaving ? t('profile.modals.saving') : t('profile.modals.saveChanges')"
            :is-loading="isSaving"
            @cancel="handleClose"
          />
        </form>
      </div>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="light" />
  </ion-modal>
</template>

<style lang="scss" src="./EditUserModal.scss"></style>
