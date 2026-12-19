<script setup lang="ts">
import { computed } from 'vue';
import { VALIDATION_MESSAGES } from '../../../core/constants/messages';
import { useForm } from '../../composables/useForm';
import { validators } from '../../utils/validators';
import AppInput from '../AppInput/AppInput.vue';
import AppRadioGroup from '../AppRadioGroup/AppRadioGroup.vue';
import AppSelect from '../AppSelect/AppSelect.vue';

export interface MailConfigLabels {
  sendmailOption: string;
  sendmailNote: string;
  smtpOption: string;
  smtpNote: string;
  hostLabel: string;
  hostPlaceholder: string;
  portLabel: string;
  portPlaceholder: string;
  schemeLabel: string;
  schemeStarttls: string;
  schemeStarttlsNote: string;
  schemeSsl: string;
  schemeSslNote: string;
  schemeNone: string;
  usernameLabel: string;
  usernamePlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  fromLabel: string;
  fromPlaceholder: string;
}

interface Props {
  idPrefix?: string;
  disabled?: boolean;
  radioVariant?: 'light' | 'dark';
  labels: MailConfigLabels;
}

const props = withDefaults(defineProps<Props>(), {
  idPrefix: 'mail',
  disabled: false,
  radioVariant: 'light',
});

const mailer = defineModel<string>('mailer', { required: true });
const host = defineModel<string>('host', { required: true });
const port = defineModel<string>('port', { required: true });
const scheme = defineModel<string>('scheme', { required: true });
const username = defineModel<string>('username', { required: true });
const password = defineModel<string>('password', { required: true });
const fromAddress = defineModel<string>('fromAddress', { required: true });

const usesSmtp = computed(() => mailer.value === 'smtp');

const mailerOptions = computed(() => [
  { value: 'sendmail', label: props.labels.sendmailOption, note: props.labels.sendmailNote },
  { value: 'smtp', label: props.labels.smtpOption, note: props.labels.smtpNote },
]);

const schemeOptions = computed(() => [
  { value: 'smtp', label: props.labels.schemeStarttls, note: props.labels.schemeStarttlsNote },
  { value: 'smtps', label: props.labels.schemeSsl, note: props.labels.schemeSslNote },
  { value: '', label: props.labels.schemeNone },
]);

const { errors, registerInput, validate, applyFieldErrors } = useForm([
  'mail_host',
  'mail_port',
  'mail_username',
  'mail_password',
  'mail_from_address',
] as const);

const validateRequired = validators.required();
const validateEmail = validators.email(VALIDATION_MESSAGES.emailRequired);

const onSchemeChange = (value: string): void => {
  scheme.value = value;

  if (port.value === '587' || port.value === '465') {
    port.value = value === 'smtps' ? '465' : '587';
  }
};

const applyErrors = (source: Record<string, string[]>): boolean =>
  applyFieldErrors(source, ['mail_mailer', 'mail_scheme']);

defineExpose({
  validate,
  applyErrors,
});
</script>

<template>
  <AppRadioGroup
    v-model="mailer"
    name="mail_mailer"
    :id-prefix="`${idPrefix}-mailer`"
    :options="mailerOptions"
    :variant="radioVariant"
    :disabled="disabled"
  />

  <template v-if="usesSmtp">
    <AppInput
      :id="`${idPrefix}-host`"
      :ref="registerInput('mail_host')"
      v-model="host"
      v-model:error="errors.mail_host"
      type="text"
      name="mail_host"
      :label="labels.hostLabel"
      :placeholder="labels.hostPlaceholder"
      floating-label
      :disabled="disabled"
      :validator="validateRequired"
    />

    <AppInput
      :id="`${idPrefix}-port`"
      :ref="registerInput('mail_port')"
      v-model="port"
      v-model:error="errors.mail_port"
      type="number"
      name="mail_port"
      :label="labels.portLabel"
      :placeholder="labels.portPlaceholder"
      floating-label
      :disabled="disabled"
      :validator="validateRequired"
    />

    <AppSelect
      :id="`${idPrefix}-scheme`"
      name="mail_scheme"
      :model-value="scheme"
      :label="labels.schemeLabel"
      show-label
      :options="schemeOptions"
      :disabled="disabled"
      @update:model-value="onSchemeChange"
    />

    <AppInput
      :id="`${idPrefix}-username`"
      :ref="registerInput('mail_username')"
      v-model="username"
      v-model:error="errors.mail_username"
      type="text"
      name="mail_username"
      :label="labels.usernameLabel"
      :placeholder="labels.usernamePlaceholder"
      floating-label
      :disabled="disabled"
    />

    <AppInput
      :id="`${idPrefix}-password`"
      :ref="registerInput('mail_password')"
      v-model="password"
      v-model:error="errors.mail_password"
      type="password"
      name="mail_password"
      autocomplete="new-password"
      :label="labels.passwordLabel"
      :placeholder="labels.passwordPlaceholder"
      floating-label
      :disabled="disabled"
    />

    <AppInput
      :id="`${idPrefix}-from-address`"
      :ref="registerInput('mail_from_address')"
      v-model="fromAddress"
      v-model:error="errors.mail_from_address"
      type="email"
      name="mail_from_address"
      :label="labels.fromLabel"
      :placeholder="labels.fromPlaceholder"
      floating-label
      :disabled="disabled"
      :validator="validateEmail"
    />
  </template>
</template>
