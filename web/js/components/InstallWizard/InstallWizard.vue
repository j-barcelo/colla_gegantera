<script setup lang="ts">
import {
  AppAlert,
  AppButton,
  AppInput,
  BrandingForm,
  DEFAULT_BRANDING,
  isValidHexColor,
  useForm,
  VALIDATION_MESSAGES,
  validators,
} from '@shared';
import logoCollaUrl from '@shared/assets/images/logo-colla.svg';
import { computed, onMounted, ref, watch } from 'vue';

interface Props {
  action: string;
  csrfToken: string;
  initialAppUrl?: string;
  initialOld?: Record<string, string | null>;
  initialErrors?: Record<string, string[]>;
  messages?: Record<string, string>;
}

const props = withDefaults(defineProps<Props>(), {
  initialAppUrl: '',
  initialOld: () => ({}),
  initialErrors: () => ({}),
  messages: () => ({}),
});

const DEFAULT_COLLA_NAME = DEFAULT_BRANDING.colla_name;
const DEFAULT_PRIMARY_COLOR = DEFAULT_BRANDING.primary_color;

const t = (key: string, params?: Record<string, string | number>): string => {
  let text = props.messages[key] ?? key;
  if (!params) return text;

  for (const [param, value] of Object.entries(params)) {
    text = text.replace(`:${param}`, String(value));
  }

  return text;
};

const step = ref<1 | 2 | 3 | 4>(1);
const isSubmitting = ref(false);
const formRef = ref<HTMLFormElement | null>(null);
const brandingFormRef = ref<InstanceType<typeof BrandingForm> | null>(null);

const appUrl = ref(props.initialOld.app_url || props.initialAppUrl || '');
const dbConnection = ref(props.initialOld.db_connection || 'mysql');
const dbHost = ref(props.initialOld.db_host || '127.0.0.1');
const dbPort = ref(props.initialOld.db_port || (dbConnection.value === 'pgsql' ? '5432' : '3306'));
const dbDatabase = ref(props.initialOld.db_database || 'colla_gegantera');
const dbUsername = ref(props.initialOld.db_username || 'root');
const dbPassword = ref('');

const mailMailer = ref(props.initialOld.mail_mailer === 'smtp' ? 'smtp' : 'sendmail');
const mailHost = ref(props.initialOld.mail_host || '');
const mailPort = ref(props.initialOld.mail_port || '587');
const mailScheme = ref('mail_scheme' in props.initialOld ? (props.initialOld.mail_scheme ?? '') : 'smtp');
const mailUsername = ref(props.initialOld.mail_username || '');
const mailPassword = ref('');
const mailFromAddress = ref(props.initialOld.mail_from_address || '');

const adminName = ref(props.initialOld.admin_name || '');
const adminSurname = ref(props.initialOld.admin_surname || '');
const adminEmail = ref(props.initialOld.admin_email || '');
const adminPassword = ref('');
const adminPasswordConfirmation = ref('');

const collaName = ref(props.initialOld.colla_name || DEFAULT_COLLA_NAME);
const primaryColor = ref(props.initialOld.primary_color || DEFAULT_PRIMARY_COLOR);
const collaNameError = ref('');
const primaryColorError = ref('');
const logoPreviewUrl = ref('');
const logoError = ref('');

const requiresServer = computed(() => dbConnection.value === 'mysql' || dbConnection.value === 'pgsql');
const usesSmtp = computed(() => mailMailer.value === 'smtp');

const {
  errors: step1Errors,
  generalError: step1GeneralError,
  registerInput: registerStep1Input,
  validate: validateStep1,
} = useForm(['db_host', 'db_port', 'db_database', 'db_username', 'db_password'] as const);

const {
  errors: step2Errors,
  generalError: step2GeneralError,
  registerInput: registerStep2Input,
  validate: validateStep2,
} = useForm(['app_url', 'mail_host', 'mail_port', 'mail_username', 'mail_password', 'mail_from_address'] as const);

const {
  errors: step3Errors,
  generalError: step3GeneralError,
  registerInput: registerStep3Input,
  validate: validateStep3,
  validateFieldIfTouched: validateStep3FieldIfTouched,
} = useForm(['admin_name', 'admin_surname', 'admin_email', 'admin_password', 'admin_password_confirmation'] as const);

const activeGeneralError = computed(() => step1GeneralError.value || step2GeneralError.value || step3GeneralError.value);

const validateRequired = validators.required();
const validateAppUrl = validators.httpUrl();
const validateName = validators.required(VALIDATION_MESSAGES.nameRequired);
const validateEmail = validators.email(VALIDATION_MESSAGES.emailRequired);
const validatePassword = validators.password();
const validateConfirmation = validators.passwordConfirmation(() => adminPassword.value);

const applyPrimaryColorPreview = (colorValue: string): void => {
  if (typeof document === 'undefined') return;
  const trimmed = colorValue.trim().toLowerCase();
  if (isValidHexColor(trimmed)) {
    document.documentElement.style.setProperty('--cl-primary', trimmed);
  }
};

watch(
  primaryColor,
  (nextColor) => {
    applyPrimaryColorPreview(nextColor);
  },
  { immediate: true },
);

const onLogoPreviewChange = (previewUrl: string): void => {
  logoPreviewUrl.value = previewUrl;
};

const onConnectionChange = (event: Event): void => {
  const target = event.target as HTMLSelectElement;
  dbConnection.value = target.value;

  if (dbPort.value === '3306' || dbPort.value === '5432') {
    dbPort.value = dbConnection.value === 'pgsql' ? '5432' : '3306';
  }
};

const onMailSchemeChange = (event: Event): void => {
  const target = event.target as HTMLSelectElement;
  mailScheme.value = target.value;

  if (mailPort.value === '587' || mailPort.value === '465') {
    mailPort.value = mailScheme.value === 'smtps' ? '465' : '587';
  }
};

const onPasswordChange = (): void => {
  validateStep3FieldIfTouched('admin_password_confirmation');
};

const goToStep2 = (): void => {
  if (!validateStep1()) return;
  step.value = 2;
};

const goToStep3 = (): void => {
  if (!validateStep2()) return;
  step.value = 3;
};

const goToStep4 = (): void => {
  if (!validateStep3()) return;
  step.value = 4;
};

const handleSubmit = (): void => {
  if (!brandingFormRef.value?.validate()) return;
  isSubmitting.value = true;
  formRef.value?.submit();
};

function mapFieldErrors<T extends string>(
  keys: readonly T[],
  target: Record<T, string>,
  source: Record<string, string[]>,
): boolean {
  let hasError = false;
  for (const key of keys) {
    if (source[key]?.[0]) {
      target[key] = source[key][0];
      hasError = true;
    }
  }
  return hasError;
}

const firstError = (key: string): string => props.initialErrors[key]?.[0] ?? '';

const applyStep4Errors = (): boolean => {
  collaNameError.value = firstError('colla_name');
  primaryColorError.value = firstError('primary_color');
  logoError.value = firstError('colla_logo');

  return Boolean(collaNameError.value || primaryColorError.value || logoError.value);
};

onMounted(() => {
  if (Object.keys(props.initialErrors).length === 0) return;

  step1GeneralError.value = firstError('db_connection');

  const hasStep1Error =
    mapFieldErrors(['db_host', 'db_port', 'db_database', 'db_username', 'db_password'], step1Errors, props.initialErrors) ||
    Boolean(step1GeneralError.value);

  const hasStep2Error =
    mapFieldErrors(
      ['app_url', 'mail_host', 'mail_port', 'mail_username', 'mail_password', 'mail_from_address'],
      step2Errors,
      props.initialErrors,
    ) || Boolean(firstError('mail_mailer') || firstError('mail_scheme'));

  const hasStep3Error = mapFieldErrors(
    ['admin_name', 'admin_surname', 'admin_email', 'admin_password', 'admin_password_confirmation'],
    step3Errors,
    props.initialErrors,
  );

  const hasStep4Error = applyStep4Errors();

  if (hasStep1Error) return;
  if (hasStep2Error) {
    step.value = 2;
  } else if (hasStep3Error) {
    step.value = 3;
  } else if (hasStep4Error) {
    step.value = 4;
  }
});
</script>

<template>
  <section class="c-install__body" aria-labelledby="install-heading">
    <header class="c-install__header">
      <figure class="c-install__brand">
        <img
          :src="logoPreviewUrl || logoCollaUrl"
          :alt="collaName || DEFAULT_COLLA_NAME"
          :class="['c-install__logo', { 'c-install__logo--default': !logoPreviewUrl }]"
          width="300"
          height="125"
        />
        <figcaption class="u-visually-hidden">{{ collaName || DEFAULT_COLLA_NAME }}</figcaption>
      </figure>
      <p class="c-install__step-indicator">{{ t('step_indicator', { step, label: t(`step_${step}`) }) }}</p>
    </header>

    <AppAlert v-if="activeGeneralError" variant="danger">
      {{ activeGeneralError }}
    </AppAlert>

    <form
      ref="formRef"
      class="c-install__form"
      method="POST"
      :action="action"
      enctype="multipart/form-data"
      novalidate
      @submit.prevent="handleSubmit"
    >
      <input type="hidden" name="_token" :value="csrfToken" />

      <div v-show="step === 1" class="c-install__step">
        <fieldset class="c-install__group">
          <legend class="c-install__group-title">{{ t('db_group') }}</legend>

          <div class="c-input">
            <label for="db-connection" class="u-visually-hidden">{{ t('db_connection_label') }}</label>
            <div class="c-input__row">
              <select
                id="db-connection"
                name="db_connection"
                class="c-input__control"
                :value="dbConnection"
                @change="onConnectionChange"
              >
                <option value="mysql">{{ t('db_mysql') }}</option>
                <option value="pgsql">{{ t('db_pgsql') }}</option>
                <option value="sqlite">{{ t('db_sqlite') }}</option>
              </select>
            </div>
          </div>

          <template v-if="requiresServer">
            <AppInput
              id="db-host"
              :ref="registerStep1Input('db_host')"
              v-model="dbHost"
              v-model:error="step1Errors.db_host"
              type="text"
              name="db_host"
              :label="t('db_host_label')"
              :placeholder="t('db_host_placeholder')"
              :validator="validateRequired"
            />

            <AppInput
              id="db-port"
              :ref="registerStep1Input('db_port')"
              v-model="dbPort"
              v-model:error="step1Errors.db_port"
              type="number"
              name="db_port"
              :label="t('db_port_label')"
              :placeholder="t('db_port_placeholder')"
              :validator="validateRequired"
            />

            <AppInput
              id="db-database"
              :ref="registerStep1Input('db_database')"
              v-model="dbDatabase"
              v-model:error="step1Errors.db_database"
              type="text"
              name="db_database"
              :label="t('db_database_label')"
              :placeholder="t('db_database_placeholder')"
              :validator="validateRequired"
            />

            <AppInput
              id="db-username"
              :ref="registerStep1Input('db_username')"
              v-model="dbUsername"
              v-model:error="step1Errors.db_username"
              type="text"
              name="db_username"
              :label="t('db_username_label')"
              :placeholder="t('db_username_placeholder')"
              :validator="validateRequired"
            />

            <AppInput
              id="db-password"
              :ref="registerStep1Input('db_password')"
              v-model="dbPassword"
              v-model:error="step1Errors.db_password"
              type="password"
              name="db_password"
              :label="t('db_password_label')"
              :placeholder="t('db_password_placeholder')"
            />
          </template>
        </fieldset>

        <div class="c-install__actions">
          <AppButton type="button" variant="outline-light" @click="goToStep2"> {{ t('next') }} </AppButton>
        </div>
      </div>

      <div v-show="step === 2" class="c-install__step">
        <fieldset class="c-install__group">
          <legend class="c-install__group-title">{{ t('server_group') }}</legend>

          <AppInput
            id="app-url"
            :ref="registerStep2Input('app_url')"
            v-model="appUrl"
            v-model:error="step2Errors.app_url"
            type="url"
            name="app_url"
            :label="t('app_url_label')"
            :placeholder="t('app_url_placeholder')"
            :required="true"
            :disabled="isSubmitting"
            :validator="validateAppUrl"
          />
        </fieldset>

        <fieldset class="c-install__group">
          <legend class="c-install__group-title">{{ t('mail_group') }}</legend>

          <div class="c-input">
            <label for="mail-mailer" class="u-visually-hidden">{{ t('mail_mailer_label') }}</label>
            <div class="c-input__row">
              <select id="mail-mailer" v-model="mailMailer" name="mail_mailer" class="c-input__control">
                <option value="sendmail">{{ t('mail_sendmail') }}</option>
                <option value="smtp">{{ t('mail_smtp') }}</option>
              </select>
            </div>
          </div>

          <p v-if="!usesSmtp" class="c-install__hint">
            {{ t('mail_sendmail_hint') }}
          </p>

          <template v-else>
            <AppInput
              id="mail-host"
              :ref="registerStep2Input('mail_host')"
              v-model="mailHost"
              v-model:error="step2Errors.mail_host"
              type="text"
              name="mail_host"
              :label="t('mail_host_label')"
              :placeholder="t('mail_host_placeholder')"
              :disabled="isSubmitting"
              :validator="validateRequired"
            />

            <AppInput
              id="mail-port"
              :ref="registerStep2Input('mail_port')"
              v-model="mailPort"
              v-model:error="step2Errors.mail_port"
              type="number"
              name="mail_port"
              :label="t('mail_port_label')"
              :placeholder="t('mail_port_placeholder')"
              :disabled="isSubmitting"
              :validator="validateRequired"
            />

            <div class="c-input">
              <label for="mail-scheme" class="u-visually-hidden">{{ t('mail_scheme_label') }}</label>
              <div class="c-input__row">
                <select
                  id="mail-scheme"
                  name="mail_scheme"
                  class="c-input__control"
                  :value="mailScheme"
                  :disabled="isSubmitting"
                  @change="onMailSchemeChange"
                >
                  <option value="smtp">{{ t('mail_scheme_starttls') }}</option>
                  <option value="smtps">{{ t('mail_scheme_ssl') }}</option>
                  <option value="">{{ t('mail_scheme_none') }}</option>
                </select>
              </div>
            </div>

            <AppInput
              id="mail-username"
              :ref="registerStep2Input('mail_username')"
              v-model="mailUsername"
              v-model:error="step2Errors.mail_username"
              type="text"
              name="mail_username"
              :label="t('mail_username_label')"
              :placeholder="t('mail_username_placeholder')"
              :disabled="isSubmitting"
            />

            <AppInput
              id="mail-password"
              :ref="registerStep2Input('mail_password')"
              v-model="mailPassword"
              v-model:error="step2Errors.mail_password"
              type="password"
              name="mail_password"
              autocomplete="new-password"
              :label="t('mail_password_label')"
              :placeholder="t('mail_password_placeholder')"
              :disabled="isSubmitting"
            />

            <AppInput
              id="mail-from-address"
              :ref="registerStep2Input('mail_from_address')"
              v-model="mailFromAddress"
              v-model:error="step2Errors.mail_from_address"
              type="email"
              name="mail_from_address"
              :label="t('mail_from_label')"
              :placeholder="t('mail_from_placeholder')"
              :disabled="isSubmitting"
              :validator="validateEmail"
            />
          </template>
        </fieldset>

        <div class="c-install__actions">
          <AppButton type="button" variant="outline-light" :disabled="isSubmitting" @click="step = 1">
            {{ t('back') }}
          </AppButton>

          <AppButton type="button" variant="outline-light" :disabled="isSubmitting" @click="goToStep3">
            {{ t('next') }}
          </AppButton>
        </div>
      </div>

      <div v-show="step === 3" class="c-install__step">
        <AppInput
          id="admin-name"
          :ref="registerStep3Input('admin_name')"
          v-model="adminName"
          v-model:error="step3Errors.admin_name"
          type="text"
          name="admin_name"
          :label="t('admin_name_label')"
          :placeholder="t('admin_name_placeholder')"
          :disabled="isSubmitting"
          :validator="validateName"
        />

        <AppInput
          id="admin-surname"
          :ref="registerStep3Input('admin_surname')"
          v-model="adminSurname"
          v-model:error="step3Errors.admin_surname"
          type="text"
          name="admin_surname"
          :label="t('admin_surname_label')"
          :placeholder="t('admin_surname_placeholder')"
          :disabled="isSubmitting"
        />

        <AppInput
          id="admin-email"
          :ref="registerStep3Input('admin_email')"
          v-model="adminEmail"
          v-model:error="step3Errors.admin_email"
          type="email"
          name="admin_email"
          autocomplete="email"
          :label="t('admin_email_label')"
          :placeholder="t('admin_email_placeholder')"
          :disabled="isSubmitting"
          :validator="validateEmail"
        />

        <AppInput
          id="admin-password"
          :ref="registerStep3Input('admin_password')"
          v-model="adminPassword"
          v-model:error="step3Errors.admin_password"
          type="password"
          name="admin_password"
          autocomplete="new-password"
          :label="t('admin_password_label')"
          :placeholder="t('admin_password_placeholder')"
          :disabled="isSubmitting"
          :validator="validatePassword"
          @update:model-value="onPasswordChange"
        />

        <AppInput
          id="admin-password-confirmation"
          :ref="registerStep3Input('admin_password_confirmation')"
          v-model="adminPasswordConfirmation"
          v-model:error="step3Errors.admin_password_confirmation"
          type="password"
          name="admin_password_confirmation"
          autocomplete="new-password"
          :label="t('admin_password_confirm_label')"
          :placeholder="t('admin_password_confirm_placeholder')"
          :disabled="isSubmitting"
          :validator="validateConfirmation"
        />

        <div class="c-install__actions">
          <AppButton type="button" variant="outline-light" :disabled="isSubmitting" @click="step = 2">
            {{ t('back') }}
          </AppButton>

          <AppButton type="button" variant="outline-light" :disabled="isSubmitting" @click="goToStep4">
            {{ t('next') }}
          </AppButton>
        </div>
      </div>

      <div v-show="step === 4" class="c-install__step">
        <BrandingForm
          ref="brandingFormRef"
          v-model:colla-name="collaName"
          v-model:primary-color="primaryColor"
          v-model:colla-name-error="collaNameError"
          v-model:primary-color-error="primaryColorError"
          v-model:logo-error="logoError"
          id-prefix="install"
          :disabled="isSubmitting"
          :show-preview="false"
          @logo-preview-change="onLogoPreviewChange"
        />

        <div class="c-install__actions">
          <AppButton type="button" variant="outline-light" :disabled="isSubmitting" @click="step = 3">
            {{ t('back') }}
          </AppButton>

          <AppButton type="submit" variant="outline-light" :disabled="isSubmitting">
            {{ isSubmitting ? t('submitting') : t('submit') }}
          </AppButton>
        </div>
      </div>
    </form>
  </section>
</template>

<style lang="scss" src="./InstallWizard.scss"></style>
