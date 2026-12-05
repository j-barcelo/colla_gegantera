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
  initialOld?: Record<string, string>;
  initialErrors?: Record<string, string[]>;
}

const props = withDefaults(defineProps<Props>(), {
  initialAppUrl: '',
  initialOld: () => ({}),
  initialErrors: () => ({}),
});

const DEFAULT_COLLA_NAME = DEFAULT_BRANDING.colla_name;
const DEFAULT_PRIMARY_COLOR = DEFAULT_BRANDING.primary_color;

const STEP_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Configuració del servidor',
  2: 'Compte administrador',
  3: 'Personalització de la colla',
};

const step = ref<1 | 2 | 3>(1);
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

const {
  errors: step1Errors,
  generalError: step1GeneralError,
  registerInput: registerStep1Input,
  validate: validateStep1,
} = useForm(['app_url', 'db_host', 'db_port', 'db_database', 'db_username', 'db_password'] as const);

const {
  errors: step2Errors,
  generalError: step2GeneralError,
  registerInput: registerStep2Input,
  validate: validateStep2,
  validateFieldIfTouched: validateStep2FieldIfTouched,
} = useForm(['admin_name', 'admin_surname', 'admin_email', 'admin_password', 'admin_password_confirmation'] as const);

const activeGeneralError = computed(() => step1GeneralError.value || step2GeneralError.value);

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

const onPasswordChange = (): void => {
  validateStep2FieldIfTouched('admin_password_confirmation');
};

const goToStep2 = (): void => {
  if (!validateStep1()) return;
  step.value = 2;
};

const goToStep3 = (): void => {
  if (!validateStep2()) return;
  step.value = 3;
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

const applyStep3Errors = (): boolean => {
  collaNameError.value = firstError('colla_name');
  primaryColorError.value = firstError('primary_color');
  logoError.value = firstError('colla_logo');

  return Boolean(collaNameError.value || primaryColorError.value || logoError.value);
};

onMounted(() => {
  if (Object.keys(props.initialErrors).length === 0) return;

  step1GeneralError.value = firstError('db_connection');

  const hasStep1Error =
    mapFieldErrors(
      ['app_url', 'db_host', 'db_port', 'db_database', 'db_username', 'db_password'],
      step1Errors,
      props.initialErrors,
    ) || Boolean(step1GeneralError.value);

  const hasStep2Error = mapFieldErrors(
    ['admin_name', 'admin_surname', 'admin_email', 'admin_password', 'admin_password_confirmation'],
    step2Errors,
    props.initialErrors,
  );

  const hasStep3Error = applyStep3Errors();

  if (hasStep1Error) return;
  if (hasStep2Error) {
    step.value = 2;
  } else if (hasStep3Error) {
    step.value = 3;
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
      <p class="c-install__step-indicator">Pas {{ step }} de 3 — {{ STEP_LABELS[step] }}</p>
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
          <legend class="c-install__group-title">Dades del servidor</legend>

          <AppInput
            id="app-url"
            :ref="registerStep1Input('app_url')"
            v-model="appUrl"
            v-model:error="step1Errors.app_url"
            type="url"
            name="app_url"
            label="URL pública del lloc"
            placeholder="https://colla.cat"
            :required="true"
            :disabled="isSubmitting"
            :validator="validateAppUrl"
          />
        </fieldset>

        <fieldset class="c-install__group">
          <legend class="c-install__group-title">Base de dades</legend>

          <div class="c-input">
            <label for="db-connection" class="u-visually-hidden">Motor de base de dades</label>
            <div class="c-input__row">
              <select
                id="db-connection"
                name="db_connection"
                class="c-input__control"
                :value="dbConnection"
                @change="onConnectionChange"
              >
                <option value="mysql">MySQL (Recomanat)</option>
                <option value="pgsql">PostgreSQL</option>
                <option value="sqlite">SQLite</option>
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
              label="Servidor (Host)"
              placeholder="Servidor (ex: 127.0.0.1)"
              :validator="validateRequired"
            />

            <AppInput
              id="db-port"
              :ref="registerStep1Input('db_port')"
              v-model="dbPort"
              v-model:error="step1Errors.db_port"
              type="number"
              name="db_port"
              label="Port"
              placeholder="Port (ex: 3306)"
              :validator="validateRequired"
            />

            <AppInput
              id="db-database"
              :ref="registerStep1Input('db_database')"
              v-model="dbDatabase"
              v-model:error="step1Errors.db_database"
              type="text"
              name="db_database"
              label="Nom de la base de dades"
              placeholder="Nom de la base de dades"
              :validator="validateRequired"
            />

            <AppInput
              id="db-username"
              :ref="registerStep1Input('db_username')"
              v-model="dbUsername"
              v-model:error="step1Errors.db_username"
              type="text"
              name="db_username"
              label="Usuari de la base de dades"
              placeholder="Usuari de la base de dades"
              :validator="validateRequired"
            />

            <AppInput
              id="db-password"
              :ref="registerStep1Input('db_password')"
              v-model="dbPassword"
              v-model:error="step1Errors.db_password"
              type="password"
              name="db_password"
              label="Contrasenya de la base de dades"
              placeholder="Contrasenya de la base de dades (opcional)"
            />
          </template>
        </fieldset>

        <div class="c-install__actions">
          <AppButton type="button" variant="outline-light" @click="goToStep2"> SEGÜENT </AppButton>
        </div>
      </div>

      <div v-show="step === 2" class="c-install__step">
        <AppInput
          id="admin-name"
          :ref="registerStep2Input('admin_name')"
          v-model="adminName"
          v-model:error="step2Errors.admin_name"
          type="text"
          name="admin_name"
          label="Nom"
          placeholder="Nom"
          :disabled="isSubmitting"
          :validator="validateName"
        />

        <AppInput
          id="admin-surname"
          :ref="registerStep2Input('admin_surname')"
          v-model="adminSurname"
          v-model:error="step2Errors.admin_surname"
          type="text"
          name="admin_surname"
          label="Cognoms"
          placeholder="Cognoms"
          :disabled="isSubmitting"
        />

        <AppInput
          id="admin-email"
          :ref="registerStep2Input('admin_email')"
          v-model="adminEmail"
          v-model:error="step2Errors.admin_email"
          type="email"
          name="admin_email"
          autocomplete="email"
          label="Correu electrònic"
          placeholder="Correu electrònic"
          :disabled="isSubmitting"
          :validator="validateEmail"
        />

        <AppInput
          id="admin-password"
          :ref="registerStep2Input('admin_password')"
          v-model="adminPassword"
          v-model:error="step2Errors.admin_password"
          type="password"
          name="admin_password"
          autocomplete="new-password"
          label="Contrasenya (mínim 8 caràcters)"
          placeholder="Contrasenya (mínim 8 caràcters)"
          :disabled="isSubmitting"
          :validator="validatePassword"
          @update:model-value="onPasswordChange"
        />

        <AppInput
          id="admin-password-confirmation"
          :ref="registerStep2Input('admin_password_confirmation')"
          v-model="adminPasswordConfirmation"
          v-model:error="step2Errors.admin_password_confirmation"
          type="password"
          name="admin_password_confirmation"
          autocomplete="new-password"
          label="Confirma la contrasenya"
          placeholder="Confirma la contrasenya"
          :disabled="isSubmitting"
          :validator="validateConfirmation"
        />

        <div class="c-install__actions">
          <AppButton type="button" variant="outline-light" :disabled="isSubmitting" @click="step = 1">
            ENRERE
          </AppButton>

          <AppButton type="button" variant="outline-light" :disabled="isSubmitting" @click="goToStep3">
            SEGÜENT
          </AppButton>
        </div>
      </div>

      <div v-show="step === 3" class="c-install__step">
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
          <AppButton type="button" variant="outline-light" :disabled="isSubmitting" @click="step = 2">
            ENRERE
          </AppButton>

          <AppButton type="submit" variant="outline-light" :disabled="isSubmitting">
            {{ isSubmitting ? 'INSTAL·LANT...' : 'INSTAL·LAR' }}
          </AppButton>
        </div>
      </div>
    </form>
  </section>
</template>

<style lang="scss" src="./InstallWizard.scss"></style>
