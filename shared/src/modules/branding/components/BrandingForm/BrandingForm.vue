<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref } from 'vue';
import defaultLogoUrl from '../../../../../assets/images/logo-colla.svg';
import { useForm } from '../../../../forms/composables/useForm';
import { VALIDATION_MESSAGES } from '../../../../core/constants/messages';
import { sharedCa } from '../../../../locales/ca';
import { resolveStorageUrl } from '../../../../core/utils/api';
import { BRANDING_COLOR_PRESETS, DEFAULT_BRANDING, isValidHexColor } from '../../utils/branding';
import { validators } from '../../../../forms/utils/validators';
import AppFileInput from '../../../../forms/components/AppFileInput/AppFileInput.vue';
import AppInput from '../../../../forms/components/AppInput/AppInput.vue';

interface Props {
  existingLogoUrl?: string | null;
  idPrefix?: string;
  disabled?: boolean;
  showPreview?: boolean;
  changeLogoLabel?: string;
  logoInputLabel?: string;
  collaNameLabel?: string;
  collaNamePlaceholder?: string;
  presetsAriaLabel?: string;
  hexInputLabel?: string;
  colorPickerAriaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  existingLogoUrl: null,
  idPrefix: 'branding',
  disabled: false,
  showPreview: true,
  changeLogoLabel: sharedCa.branding.changeLogo,
  logoInputLabel: sharedCa.branding.logoInputLabel,
  collaNameLabel: sharedCa.branding.collaNameLabel,
  collaNamePlaceholder: sharedCa.branding.collaNamePlaceholder,
  presetsAriaLabel: sharedCa.branding.presetsAriaLabel,
  hexInputLabel: sharedCa.branding.hexInputLabel,
  colorPickerAriaLabel: sharedCa.branding.colorPickerAriaLabel,
});

const collaName = defineModel<string>('collaName', { required: true });
const primaryColor = defineModel<string>('primaryColor', { required: true });
const collaNameError = defineModel<string>('collaNameError', { default: '' });
const primaryColorError = defineModel<string>('primaryColorError', { default: '' });
const logoError = defineModel<string>('logoError', { default: '' });

const emit = defineEmits<{
  'logo-change': [file: File | null];
  'logo-preview-change': [previewUrl: string];
}>();

const LOGO_ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml,.svg';

const logoInputRef = ref<InstanceType<typeof AppFileInput> | null>(null);
const pendingLogoFile = ref<File | null>(null);
const logoPreviewUrl = ref('');

const {
  registerInput,
  validate: validateFields,
  validateFieldIfTouched,
} = useForm(['colla_name', 'primary_color'] as const);

const validateCollaName = validators.required(VALIDATION_MESSAGES.collaNameRequired);
const validatePrimaryColor = validators.hexColor(VALIDATION_MESSAGES.required, VALIDATION_MESSAGES.hexColorInvalid);
const validateLogoFile = validators.logoFile();

const normalizedPreviewColor = computed(() =>
  isValidHexColor(primaryColor.value) ? primaryColor.value.trim().toLowerCase() : DEFAULT_BRANDING.primary_color,
);

const currentLogoSrc = computed(() => {
  if (logoPreviewUrl.value) return logoPreviewUrl.value;
  return resolveStorageUrl(props.existingLogoUrl) || defaultLogoUrl;
});

const isDefaultLogoActive = computed(() => !logoPreviewUrl.value && !props.existingLogoUrl);

const clearObjectPreview = (): void => {
  if (logoPreviewUrl.value) {
    URL.revokeObjectURL(logoPreviewUrl.value);
    logoPreviewUrl.value = '';
    emit('logo-preview-change', '');
  }
  pendingLogoFile.value = null;
};

const clearLogoState = (): void => {
  clearObjectPreview();
  logoInputRef.value?.clear();
  logoError.value = '';
  emit('logo-change', null);
};

const onLogoFileChange = (files: File[]): void => {
  const file = files[0];
  if (!file) return;

  const validationError = validateLogoFile(file);
  if (validationError) {
    clearLogoState();
    logoError.value = validationError;
    return;
  }

  clearObjectPreview();
  logoError.value = '';
  pendingLogoFile.value = file;
  logoPreviewUrl.value = URL.createObjectURL(file);
  emit('logo-change', file);
  emit('logo-preview-change', logoPreviewUrl.value);
};

const applyPrimaryColor = (hex: string): void => {
  primaryColor.value = hex;
  primaryColorError.value = '';
  void nextTick(() => validateFieldIfTouched('primary_color'));
};

const onColorPickerInput = (event: Event): void => {
  const target = event.target as HTMLInputElement;
  applyPrimaryColor(target.value.toLowerCase());
};

const validate = (): boolean => validateFields() && !logoError.value;

onUnmounted(() => {
  clearObjectPreview();
});

defineExpose({
  validate,
  clearLogoState,
});
</script>

<template>
  <div class="c-branding-form">
    <div v-if="showPreview" class="c-branding-form__preview">
      <img
        :src="currentLogoSrc"
        :alt="collaName || DEFAULT_BRANDING.colla_name"
        :class="['c-branding-form__preview-logo', { 'c-branding-form__preview-logo--default': isDefaultLogoActive }]"
        width="240"
        height="100"
      />
      <p class="c-branding-form__preview-name">{{ collaName || DEFAULT_BRANDING.colla_name }}</p>
    </div>

    <div class="c-branding-form__fields">
      <div class="c-branding-form__logo-field">
        <div class="c-branding-form__logo-controls">
          <AppFileInput
            :id="`${idPrefix}-colla-logo`"
            ref="logoInputRef"
            name="colla_logo"
            :label="logoInputLabel"
            :button-label="changeLogoLabel"
            :accept="LOGO_ACCEPT"
            :disabled="disabled"
            @change="onLogoFileChange"
          />
        </div>
        <p v-if="pendingLogoFile" class="c-branding-form__logo-meta">{{ pendingLogoFile.name }}</p>
        <p v-if="logoError" class="c-branding-form__field-error" role="alert">{{ logoError }}</p>
      </div>

      <AppInput
        :id="`${idPrefix}-colla-name`"
        :ref="registerInput('colla_name')"
        v-model="collaName"
        v-model:error="collaNameError"
        type="text"
        name="colla_name"
        :label="collaNameLabel"
        :placeholder="collaNamePlaceholder"
        required
        :disabled="disabled"
        :validator="validateCollaName"
      />

      <div class="c-branding-form__color-field">
        <fieldset class="c-branding-form__color-presets">
          <legend class="u-visually-hidden">{{ presetsAriaLabel }}</legend>
          <button
            v-for="preset in BRANDING_COLOR_PRESETS"
            :key="preset.hex"
            type="button"
            :class="[
              'c-branding-form__color-preset',
              { 'c-branding-form__color-preset--active': normalizedPreviewColor === preset.hex },
            ]"
            :style="{ backgroundColor: preset.hex }"
            :title="`${preset.label} (${preset.hex})`"
            :aria-label="`${preset.label} (${preset.hex})`"
            :aria-pressed="normalizedPreviewColor === preset.hex"
            :disabled="disabled"
            @click="applyPrimaryColor(preset.hex)"
          ></button>
        </fieldset>
        <AppInput
          :id="`${idPrefix}-primary-color`"
          :ref="registerInput('primary_color')"
          v-model="primaryColor"
          v-model:error="primaryColorError"
          type="text"
          name="primary_color"
          :label="hexInputLabel"
          :placeholder="DEFAULT_BRANDING.primary_color"
          required
          :disabled="disabled"
          :validator="validatePrimaryColor"
        >
          <template #prefix>
            <input
              :id="`${idPrefix}-primary-color-picker`"
              type="color"
              class="c-branding-form__color-picker"
              :value="normalizedPreviewColor"
              :disabled="disabled"
              :aria-label="colorPickerAriaLabel"
              @input="onColorPickerInput"
            />
          </template>
        </AppInput>
      </div>
    </div>
  </div>
</template>

<style lang="scss" src="./BrandingForm.scss"></style>
