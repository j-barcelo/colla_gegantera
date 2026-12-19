<script setup lang="ts">
import {
  AdminAccountForm,
  AppAlert,
  AppButton,
  BrandingForm,
  DatabaseConfigForm,
  DEFAULT_BRANDING,
  isValidHexColor,
  ServerConfigForm,
  type AdminAccountLabels,
  type DatabaseConfigLabels,
  type ServerConfigLabels,
} from '@shared';
import logoCollaUrl from '@shared/assets/images/logo-colla.svg';
import { computed, onMounted, ref, watch } from 'vue';

interface Props {
  action: string;
  testDatabaseUrl?: string;
  csrfToken: string;
  initialAppUrl?: string;
  initialOld?: Record<string, string | null>;
  initialErrors?: Record<string, string[]>;
  messages?: Record<string, string>;
}

const props = withDefaults(defineProps<Props>(), {
  testDatabaseUrl: '/install/test-database',
  initialAppUrl: '',
  initialOld: () => ({}),
  initialErrors: () => ({}),
  messages: () => ({}),
});

const DEFAULT_COLLA_NAME = DEFAULT_BRANDING.colla_name;
const DEFAULT_PRIMARY_COLOR = DEFAULT_BRANDING.primary_color;

const t = (key: string): string => props.messages[key] ?? key;

const step = ref<1 | 2 | 3 | 4>(1);
const isTestingDb = ref(false);
const isSubmitting = ref(false);
const generalError = ref('');

const formRef = ref<HTMLFormElement | null>(null);
const databaseFormRef = ref<InstanceType<typeof DatabaseConfigForm> | null>(null);
const serverFormRef = ref<InstanceType<typeof ServerConfigForm> | null>(null);
const adminFormRef = ref<InstanceType<typeof AdminAccountForm> | null>(null);
const brandingFormRef = ref<InstanceType<typeof BrandingForm> | null>(null);

const dbConnection = ref(props.initialOld.db_connection || 'mysql');
const dbHost = ref(props.initialOld.db_host || '127.0.0.1');
const dbPort = ref(props.initialOld.db_port || (dbConnection.value === 'pgsql' ? '5432' : '3306'));
const dbDatabase = ref(props.initialOld.db_database || 'colla_gegantera');
const dbUsername = ref(props.initialOld.db_username || 'root');
const dbPassword = ref('');

const appUrl = ref(props.initialOld.app_url || props.initialAppUrl || '');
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

const databaseLabels = computed<DatabaseConfigLabels>(() => ({
  groupTitle: t('db_group'),
  connectionLabel: t('db_connection_label'),
  mysqlLabel: t('db_mysql'),
  mysqlNote: t('db_mysql_note'),
  pgsqlLabel: t('db_pgsql'),
  sqliteLabel: t('db_sqlite'),
  hostLabel: t('db_host_label'),
  hostPlaceholder: t('db_host_placeholder'),
  portLabel: t('db_port_label'),
  portPlaceholder: t('db_port_placeholder'),
  databaseLabel: t('db_database_label'),
  databasePlaceholder: t('db_database_placeholder'),
  usernameLabel: t('db_username_label'),
  usernamePlaceholder: t('db_username_placeholder'),
  passwordLabel: t('db_password_label'),
  passwordPlaceholder: t('db_password_placeholder'),
}));

const serverLabels = computed<ServerConfigLabels>(() => ({
  serverGroup: t('server_group'),
  appUrlLabel: t('app_url_label'),
  appUrlPlaceholder: t('app_url_placeholder'),
  mailGroup: t('mail_group'),
  mailHint: t('mail_hint'),
  sendmailOption: t('mail_sendmail_option'),
  sendmailNote: t('mail_sendmail_note'),
  smtpOption: t('mail_smtp_option'),
  smtpNote: t('mail_smtp_note'),
  hostLabel: t('mail_host_label'),
  hostPlaceholder: t('mail_host_placeholder'),
  portLabel: t('mail_port_label'),
  portPlaceholder: t('mail_port_placeholder'),
  schemeLabel: t('mail_scheme_label'),
  schemeStarttls: t('mail_scheme_starttls'),
  schemeStarttlsNote: t('mail_scheme_starttls_note'),
  schemeSsl: t('mail_scheme_ssl'),
  schemeSslNote: t('mail_scheme_ssl_note'),
  schemeNone: t('mail_scheme_none'),
  usernameLabel: t('mail_username_label'),
  usernamePlaceholder: t('mail_username_placeholder'),
  passwordLabel: t('mail_password_label'),
  passwordPlaceholder: t('mail_password_placeholder'),
  fromLabel: t('mail_from_label'),
  fromPlaceholder: t('mail_from_placeholder'),
}));

const adminLabels = computed<AdminAccountLabels>(() => ({
  nameLabel: t('admin_name_label'),
  namePlaceholder: t('admin_name_placeholder'),
  surnameLabel: t('admin_surname_label'),
  surnamePlaceholder: t('admin_surname_placeholder'),
  emailLabel: t('admin_email_label'),
  emailPlaceholder: t('admin_email_placeholder'),
  passwordLabel: t('admin_password_label'),
  passwordPlaceholder: t('admin_password_placeholder'),
  passwordConfirmLabel: t('admin_password_confirm_label'),
  passwordConfirmPlaceholder: t('admin_password_confirm_placeholder'),
}));

const applyPrimaryColorPreview = (colorValue: string): void => {
  if (typeof document === 'undefined') return;
  const trimmed = colorValue.trim().toLowerCase();
  if (isValidHexColor(trimmed)) {
    document.documentElement.style.setProperty('--cl-primary', trimmed);
  }
};

watch(primaryColor, applyPrimaryColorPreview, { immediate: true });

const goToStep2 = async (): Promise<void> => {
  if (!databaseFormRef.value?.validate()) return;

  generalError.value = '';
  isTestingDb.value = true;

  try {
    const response = await fetch(props.testDatabaseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-CSRF-TOKEN': props.csrfToken,
      },
      body: JSON.stringify({
        db_connection: dbConnection.value,
        db_host: dbHost.value,
        db_port: dbPort.value,
        db_database: dbDatabase.value,
        db_username: dbUsername.value,
        db_password: dbPassword.value,
      }),
    });

    if (response.ok) {
      step.value = 2;
      return;
    }

    const payload = (await response.json().catch(() => ({}))) as {
      message?: string;
      errors?: Record<string, string[]>;
    };

    if (payload.errors) databaseFormRef.value?.applyErrors(payload.errors);
    generalError.value = payload.message || t('db_test_error');
  } catch {
    generalError.value = t('db_test_error');
  } finally {
    isTestingDb.value = false;
  }
};

const goToStep3 = (): void => {
  if (!serverFormRef.value?.validate()) return;
  step.value = 3;
};

const goToStep4 = (): void => {
  if (!adminFormRef.value?.validate()) return;
  step.value = 4;
};

const handleSubmit = (): void => {
  if (!brandingFormRef.value?.validate()) return;
  isSubmitting.value = true;
  formRef.value?.submit();
};

const firstError = (key: string): string => props.initialErrors[key]?.[0] ?? '';

const applyStep4Errors = (): boolean => {
  collaNameError.value = firstError('colla_name');
  primaryColorError.value = firstError('primary_color');
  logoError.value = firstError('colla_logo');

  return Boolean(collaNameError.value || primaryColorError.value || logoError.value);
};

onMounted(() => {
  if (Object.keys(props.initialErrors).length === 0) return;

  generalError.value = firstError('db_connection');

  const hasStep1Error =
    (databaseFormRef.value?.applyErrors(props.initialErrors) ?? false) || Boolean(generalError.value);
  const hasStep2Error = serverFormRef.value?.applyErrors(props.initialErrors) ?? false;
  const hasStep3Error = adminFormRef.value?.applyErrors(props.initialErrors) ?? false;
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
      <p class="c-install__step-indicator">
        {{ t('step_prefix') }} <strong>{{ step }}</strong> {{ t('step_of') }} <strong>4</strong> -
        <strong>{{ t(`step_${step}`) }}</strong>
      </p>
    </header>

    <AppAlert v-if="generalError" variant="danger">
      {{ generalError }}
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
        <DatabaseConfigForm
          ref="databaseFormRef"
          v-model:connection="dbConnection"
          v-model:host="dbHost"
          v-model:port="dbPort"
          v-model:database="dbDatabase"
          v-model:username="dbUsername"
          v-model:password="dbPassword"
          id-prefix="db"
          :disabled="isSubmitting || isTestingDb"
          :labels="databaseLabels"
        />

        <div class="c-install__actions">
          <AppButton :disabled="isTestingDb || isSubmitting" @click="goToStep2">
            {{ isTestingDb ? t('checking') : t('next') }}
          </AppButton>
        </div>
      </div>

      <div v-show="step === 2" class="c-install__step">
        <ServerConfigForm
          ref="serverFormRef"
          v-model:app-url="appUrl"
          v-model:mail-mailer="mailMailer"
          v-model:mail-host="mailHost"
          v-model:mail-port="mailPort"
          v-model:mail-scheme="mailScheme"
          v-model:mail-username="mailUsername"
          v-model:mail-password="mailPassword"
          v-model:mail-from-address="mailFromAddress"
          id-prefix="install"
          :disabled="isSubmitting"
          :labels="serverLabels"
        />

        <div class="c-install__actions">
          <AppButton :disabled="isSubmitting" @click="step = 1">
            {{ t('back') }}
          </AppButton>

          <AppButton :disabled="isSubmitting" @click="goToStep3">
            {{ t('next') }}
          </AppButton>
        </div>
      </div>

      <div v-show="step === 3" class="c-install__step">
        <AdminAccountForm
          ref="adminFormRef"
          v-model:name="adminName"
          v-model:surname="adminSurname"
          v-model:email="adminEmail"
          v-model:password="adminPassword"
          v-model:password-confirmation="adminPasswordConfirmation"
          id-prefix="admin"
          :disabled="isSubmitting"
          :labels="adminLabels"
        />

        <div class="c-install__actions">
          <AppButton :disabled="isSubmitting" @click="step = 2">
            {{ t('back') }}
          </AppButton>

          <AppButton :disabled="isSubmitting" @click="goToStep4">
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
          @logo-preview-change="logoPreviewUrl = $event"
        />

        <div class="c-install__actions">
          <AppButton :disabled="isSubmitting" @click="step = 3">
            {{ t('back') }}
          </AppButton>

          <AppButton type="submit" :disabled="isSubmitting">
            {{ isSubmitting ? t('submitting') : t('submit') }}
          </AppButton>
        </div>
      </div>
    </form>
  </section>
</template>

<style lang="scss" src="./InstallWizard.scss"></style>
