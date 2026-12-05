<script setup lang="ts">
import {
  AppAlert,
  AppButton,
  AppFileInput,
  AppInput,
  BRANDING_COLOR_PRESETS,
  DEFAULT_BRANDING,
  isValidHexColor,
  useForm,
  VALIDATION_MESSAGES,
  validators,
} from '@shared';
import logoCollaUrl from '@shared/assets/images/logo-colla.svg';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

interface Props {
  action: string;
  csrfToken: string;
  initialOld?: Record<string, string>;
  initialErrors?: Record<string, string[]>;
}

const props = withDefaults(defineProps<Props>(), {
  initialOld: () => ({}),
  initialErrors: () => ({}),
});

const DEFAULT_COLLA_NAME = DEFAULT_BRANDING.colla_name;
const DEFAULT_PRIMARY_COLOR = DEFAULT_BRANDING.primary_color;
const PRIMARY_COLOR_PRESETS = BRANDING_COLOR_PRESETS;

const STEP_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Base de dades',
  2: 'Compte administrador',
  3: 'Personalització de la colla',
};

const step = ref<1 | 2 | 3>(1);
const isSubmitting = ref(false);
const formRef = ref<HTMLFormElement | null>(null);
const logoInputRef = ref<InstanceType<typeof AppFileInput> | null>(null);

const dbConnection = ref(props.initialOld.db_connection || 'sqlite');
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
const logoPreviewUrl = ref('');
const selectedLogoName = ref('');
const logoError = ref('');

const requiresServer = computed(() => dbConnection.value === 'mysql' || dbConnection.value === 'pgsql');
const normalizedPickerColor = computed(() =>
  isValidHexColor(primaryColor.value) ? primaryColor.value.trim().toLowerCase() : DEFAULT_PRIMARY_COLOR,
);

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
  validateFieldIfTouched: validateStep2FieldIfTouched,
} = useForm(['admin_name', 'admin_surname', 'admin_email', 'admin_password', 'admin_password_confirmation'] as const);

const {
  errors: step3Errors,
  generalError: step3GeneralError,
  registerInput: registerStep3Input,
  validate: validateStep3,
} = useForm(['colla_name', 'primary_color'] as const);

const activeGeneralError = computed(
  () => step1GeneralError.value || step2GeneralError.value || step3GeneralError.value,
);

const validateRequired = validators.required();
const validateName = validators.required(VALIDATION_MESSAGES.nameRequired);
const validateEmail = validators.email(VALIDATION_MESSAGES.emailRequired);
const validatePassword = validators.password();
const validateConfirmation = validators.passwordConfirmation(() => adminPassword.value);
const validateCollaName = validators.required(VALIDATION_MESSAGES.collaNameRequired);
const validatePrimaryColor = validators.hexColor(VALIDATION_MESSAGES.required, VALIDATION_MESSAGES.hexColorInvalid);
const validateLogoFile = validators.posterFile();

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

const selectColorPreset = (hex: string): void => {
  primaryColor.value = hex;
  step3Errors.primary_color = '';
};

const onColorPickerInput = (event: Event): void => {
  const target = event.target as HTMLInputElement;
  primaryColor.value = target.value.toLowerCase();
  step3Errors.primary_color = '';
};

const clearLogoPreview = (): void => {
  if (logoPreviewUrl.value) {
    URL.revokeObjectURL(logoPreviewUrl.value);
    logoPreviewUrl.value = '';
  }
  selectedLogoName.value = '';
  logoError.value = '';
  logoInputRef.value?.clear();
};

const onLogoFileChange = (files: File[]): void => {
  const file = files[0];
  if (!file) return;

  const validationError = validateLogoFile(file);
  if (validationError) {
    clearLogoPreview();
    logoError.value = validationError;
    return;
  }

  clearLogoPreview();
  selectedLogoName.value = file.name;
  logoPreviewUrl.value = URL.createObjectURL(file);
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
  if (requiresServer.value && !validateStep1()) return;
  step.value = 2;
};

const goToStep3 = (): void => {
  if (!validateStep2()) return;
  step.value = 3;
};

const handleSubmit = (): void => {
  if (!validateStep3() || logoError.value) return;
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

onMounted(() => {
  const errEntries = Object.entries(props.initialErrors);
  if (errEntries.length === 0) return;

  let hasStep1Error = Boolean(props.initialErrors.db_connection?.[0]);
  if (props.initialErrors.db_connection?.[0]) {
    step1GeneralError.value = props.initialErrors.db_connection[0];
  }

  hasStep1Error =
    mapFieldErrors(
      ['db_host', 'db_port', 'db_database', 'db_username', 'db_password'],
      step1Errors,
      props.initialErrors,
    ) || hasStep1Error;

  const hasStep2Error = mapFieldErrors(
    ['admin_name', 'admin_surname', 'admin_email', 'admin_password', 'admin_password_confirmation'],
    step2Errors,
    props.initialErrors,
  );

  let hasStep3Error = mapFieldErrors(['colla_name', 'primary_color'], step3Errors, props.initialErrors);
  if (props.initialErrors.colla_logo?.[0]) {
    logoError.value = props.initialErrors.colla_logo[0];
    hasStep3Error = true;
  }

  if (!hasStep1Error && hasStep2Error) {
    step.value = 2;
  } else if (!hasStep1Error && !hasStep2Error && hasStep3Error) {
    step.value = 3;
  }
});

onUnmounted(() => {
  if (logoPreviewUrl.value) URL.revokeObjectURL(logoPreviewUrl.value);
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
              <option value="sqlite">SQLite (Recomanat)</option>
              <option value="mysql">MySQL / MariaDB</option>
              <option value="pgsql">PostgreSQL</option>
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
        <div class="c-install__logo-field">
          <div class="c-install__logo-controls">
            <AppFileInput
              id="colla-logo"
              ref="logoInputRef"
              name="colla_logo"
              label="Logotip de la colla"
              button-label="CANVIAR LOGOTIP"
              accept="image/png,image/jpeg,image/webp"
              :disabled="isSubmitting"
              @change="onLogoFileChange"
            />
            <button
              v-if="logoPreviewUrl"
              type="button"
              class="c-install__logo-reset"
              :disabled="isSubmitting"
              @click="clearLogoPreview"
            >
              Restablir
            </button>
          </div>
          <p v-if="selectedLogoName" class="c-install__logo-meta">{{ selectedLogoName }}</p>
          <p v-if="logoError" class="c-install__field-error" role="alert">{{ logoError }}</p>
        </div>

        <AppInput
          id="colla-name"
          :ref="registerStep3Input('colla_name')"
          v-model="collaName"
          v-model:error="step3Errors.colla_name"
          type="text"
          name="colla_name"
          label="Nom de la colla"
          placeholder="Nom de la colla (ex: Gegants del Poble)"
          :required="true"
          :disabled="isSubmitting"
          :validator="validateCollaName"
        />

        <div class="c-install__color-field">
          <fieldset class="c-install__color-presets">
            <legend class="u-visually-hidden">Colors predefinits recomanats</legend>
            <button
              v-for="preset in PRIMARY_COLOR_PRESETS"
              :key="preset.hex"
              type="button"
              :class="[
                'c-install__color-preset',
                { 'c-install__color-preset--active': normalizedPickerColor === preset.hex },
              ]"
              :style="{ backgroundColor: preset.hex }"
              :title="`${preset.label} (${preset.hex})`"
              :aria-label="`${preset.label} (${preset.hex})`"
              :aria-pressed="normalizedPickerColor === preset.hex"
              :disabled="isSubmitting"
              @click="selectColorPreset(preset.hex)"
            ></button>
          </fieldset>
          <AppInput
            id="primary-color"
            :ref="registerStep3Input('primary_color')"
            v-model="primaryColor"
            v-model:error="step3Errors.primary_color"
            type="text"
            name="primary_color"
            label="Codi hexadecimal del color primari"
            :placeholder="DEFAULT_PRIMARY_COLOR"
            :required="true"
            :disabled="isSubmitting"
            :validator="validatePrimaryColor"
          >
            <template #prefix>
              <input
                id="primary-color-picker"
                type="color"
                class="c-install__color-picker"
                :value="normalizedPickerColor"
                :disabled="isSubmitting"
                aria-label="Selector visual de color primari"
                @input="onColorPickerInput"
              />
            </template>
          </AppInput>
        </div>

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
