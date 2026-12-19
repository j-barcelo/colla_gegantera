<script setup lang="ts">
import { VALIDATION_MESSAGES } from '../../../core/constants/messages';
import { useForm } from '../../composables/useForm';
import { validators } from '../../utils/validators';
import AppInput from '../AppInput/AppInput.vue';

export interface AdminAccountLabels {
  nameLabel: string;
  namePlaceholder: string;
  surnameLabel: string;
  surnamePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  passwordConfirmLabel: string;
  passwordConfirmPlaceholder: string;
}

interface Props {
  idPrefix?: string;
  disabled?: boolean;
  labels: AdminAccountLabels;
}

withDefaults(defineProps<Props>(), {
  idPrefix: 'admin',
  disabled: false,
});

const name = defineModel<string>('name', { required: true });
const surname = defineModel<string>('surname', { required: true });
const email = defineModel<string>('email', { required: true });
const password = defineModel<string>('password', { required: true });
const passwordConfirmation = defineModel<string>('passwordConfirmation', { required: true });

const { errors, registerInput, validate, validateFieldIfTouched, applyFieldErrors } = useForm([
  'admin_name',
  'admin_surname',
  'admin_email',
  'admin_password',
  'admin_password_confirmation',
] as const);

const validateName = validators.required(VALIDATION_MESSAGES.nameRequired);
const validateEmail = validators.email(VALIDATION_MESSAGES.emailRequired);
const validatePassword = validators.password();
const validateConfirmation = validators.passwordConfirmation(() => password.value);

const onPasswordChange = (): void => {
  validateFieldIfTouched('admin_password_confirmation');
};

const applyErrors = (source: Record<string, string[]>): boolean => applyFieldErrors(source);

defineExpose({
  validate,
  applyErrors,
});
</script>

<template>
  <AppInput
    :id="`${idPrefix}-name`"
    :ref="registerInput('admin_name')"
    v-model="name"
    v-model:error="errors.admin_name"
    type="text"
    name="admin_name"
    :label="labels.nameLabel"
    :placeholder="labels.namePlaceholder"
    :disabled="disabled"
    :validator="validateName"
  />

  <AppInput
    :id="`${idPrefix}-surname`"
    :ref="registerInput('admin_surname')"
    v-model="surname"
    v-model:error="errors.admin_surname"
    type="text"
    name="admin_surname"
    :label="labels.surnameLabel"
    :placeholder="labels.surnamePlaceholder"
    :disabled="disabled"
  />

  <AppInput
    :id="`${idPrefix}-email`"
    :ref="registerInput('admin_email')"
    v-model="email"
    v-model:error="errors.admin_email"
    type="email"
    name="admin_email"
    autocomplete="email"
    :label="labels.emailLabel"
    :placeholder="labels.emailPlaceholder"
    :disabled="disabled"
    :validator="validateEmail"
  />

  <AppInput
    :id="`${idPrefix}-password`"
    :ref="registerInput('admin_password')"
    v-model="password"
    v-model:error="errors.admin_password"
    type="password"
    name="admin_password"
    autocomplete="new-password"
    :label="labels.passwordLabel"
    :placeholder="labels.passwordPlaceholder"
    :disabled="disabled"
    :validator="validatePassword"
    @update:model-value="onPasswordChange"
  />

  <AppInput
    :id="`${idPrefix}-password-confirmation`"
    :ref="registerInput('admin_password_confirmation')"
    v-model="passwordConfirmation"
    v-model:error="errors.admin_password_confirmation"
    type="password"
    name="admin_password_confirmation"
    autocomplete="new-password"
    :label="labels.passwordConfirmLabel"
    :placeholder="labels.passwordConfirmPlaceholder"
    :disabled="disabled"
    :validator="validateConfirmation"
  />
</template>
