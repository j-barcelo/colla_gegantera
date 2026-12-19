<script setup lang="ts">
import { ref } from 'vue';
import { useForm } from '../../composables/useForm';
import { validators } from '../../utils/validators';
import AppInput from '../AppInput/AppInput.vue';
import MailConfigForm, { type MailConfigLabels } from '../MailConfigForm/MailConfigForm.vue';

export interface ServerConfigLabels extends MailConfigLabels {
  serverGroup: string;
  appUrlLabel: string;
  appUrlPlaceholder: string;
  mailGroup: string;
  mailHint: string;
}

interface Props {
  idPrefix?: string;
  disabled?: boolean;
  radioVariant?: 'light' | 'dark';
  labels: ServerConfigLabels;
}

withDefaults(defineProps<Props>(), {
  idPrefix: 'server',
  disabled: false,
  radioVariant: 'light',
});

const appUrl = defineModel<string>('appUrl', { required: true });
const mailMailer = defineModel<string>('mailMailer', { required: true });
const mailHost = defineModel<string>('mailHost', { required: true });
const mailPort = defineModel<string>('mailPort', { required: true });
const mailScheme = defineModel<string>('mailScheme', { required: true });
const mailUsername = defineModel<string>('mailUsername', { required: true });
const mailPassword = defineModel<string>('mailPassword', { required: true });
const mailFromAddress = defineModel<string>('mailFromAddress', { required: true });

const mailConfigRef = ref<InstanceType<typeof MailConfigForm> | null>(null);
const { errors, registerInput, validate: validateAppUrlField, applyFieldErrors } = useForm(['app_url'] as const);
const validateAppUrl = validators.httpUrl();

const validate = (): boolean => {
  const urlValid = validateAppUrlField();
  const mailValid = mailConfigRef.value?.validate() ?? true;

  return urlValid && mailValid;
};

const applyErrors = (source: Record<string, string[]>): boolean => {
  const hasUrlError = applyFieldErrors(source);
  const hasMailError = mailConfigRef.value?.applyErrors(source) ?? false;

  return hasMailError || hasUrlError;
};

defineExpose({
  validate,
  applyErrors,
});
</script>

<template>
  <fieldset class="o-form-group">
    <legend class="o-form-group__title">{{ labels.serverGroup }}</legend>

    <AppInput
      :id="`${idPrefix}-app-url`"
      :ref="registerInput('app_url')"
      v-model="appUrl"
      v-model:error="errors.app_url"
      type="url"
      name="app_url"
      :label="labels.appUrlLabel"
      :placeholder="labels.appUrlPlaceholder"
      floating-label
      :disabled="disabled"
      :validator="validateAppUrl"
    />
  </fieldset>

  <fieldset class="o-form-group">
    <legend class="o-form-group__title">{{ labels.mailGroup }}</legend>

    <p class="o-form-group__hint">{{ labels.mailHint }}</p>

    <MailConfigForm
      ref="mailConfigRef"
      v-model:mailer="mailMailer"
      v-model:host="mailHost"
      v-model:port="mailPort"
      v-model:scheme="mailScheme"
      v-model:username="mailUsername"
      v-model:password="mailPassword"
      v-model:from-address="mailFromAddress"
      :id-prefix="`${idPrefix}-mail`"
      :radio-variant="radioVariant"
      :disabled="disabled"
      :labels="labels"
    />
  </fieldset>
</template>
