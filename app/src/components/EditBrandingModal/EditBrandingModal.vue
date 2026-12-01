<script setup lang="ts">
import ModalActionFooter from '@/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useErrorToast } from '@/composables/useErrorToast';
import { useModalSystemBars } from '@/composables/useModalSystemBars';
import { pickSingleImage } from '@/services/imagePicker';
import { SYSTEM_BAR_THEMES } from '@/services/systemBars';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import {
  AppButton,
  AppInput,
  BRANDING_COLOR_PRESETS,
  DEFAULT_BRANDING,
  iconClose,
  isValidHexColor,
  resolveStorageUrl,
  sharedCa,
  useForm,
  VALIDATION_MESSAGES,
  validators,
  type BrandingConfig,
  type UpdateBrandingPayload,
} from '@shared';
import defaultLogoUrl from '@shared/assets/images/logo-colla.svg';
import { computed, onUnmounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
  branding: BrandingConfig;
  isSaving?: boolean;
  errorMessage?: string;
}

const props = withDefaults(defineProps<Props>(), {
  isSaving: false,
  errorMessage: '',
});

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  close: [];
  save: [payload: UpdateBrandingPayload];
}>();

const { t } = useI18n();
useModalSystemBars(() => props.isOpen, 'edit-branding-modal', SYSTEM_BAR_THEMES.profileBars);
const { showErrorToast } = useErrorToast(() => props.errorMessage);

const collaName = ref(DEFAULT_BRANDING.colla_name);
const primaryColor = ref(DEFAULT_BRANDING.primary_color);
const pendingLogoFile = ref<File | null>(null);
const logoPreviewUrl = ref('');
const removeLogo = ref(false);
const logoError = ref('');

const { errors, generalError, registerInput, resetErrors, validate } = useForm(
  ['colla_name', 'primary_color'] as const,
);

const validateCollaName = validators.required(VALIDATION_MESSAGES.collaNameRequired);
const validatePrimaryColor = validators.hexColor(VALIDATION_MESSAGES.required, VALIDATION_MESSAGES.hexColorInvalid);
const validateLogoFile = validators.posterFile();

const normalizedPreviewColor = computed(() =>
  isValidHexColor(primaryColor.value) ? primaryColor.value.trim().toLowerCase() : DEFAULT_BRANDING.primary_color,
);

const currentLogoSrc = computed(() => {
  if (logoPreviewUrl.value) return logoPreviewUrl.value;
  if (removeLogo.value) return defaultLogoUrl;
  return resolveStorageUrl(props.branding.logo_url) || defaultLogoUrl;
});

const isDefaultLogoActive = computed(() => {
  if (logoPreviewUrl.value) return false;
  return removeLogo.value || !props.branding.logo_url;
});

const hasCustomOrSavedLogo = computed(() => Boolean(logoPreviewUrl.value || (!removeLogo.value && props.branding.logo_url)));

const clearObjectPreview = (): void => {
  if (logoPreviewUrl.value) {
    URL.revokeObjectURL(logoPreviewUrl.value);
    logoPreviewUrl.value = '';
  }
  pendingLogoFile.value = null;
};

const initForm = (): void => {
  clearObjectPreview();
  resetErrors();
  logoError.value = '';
  collaName.value = props.branding.colla_name || DEFAULT_BRANDING.colla_name;
  primaryColor.value = props.branding.primary_color || DEFAULT_BRANDING.primary_color;
  removeLogo.value = false;
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) initForm();
  },
  { immediate: true },
);

watch(
  () => props.errorMessage,
  (message) => {
    generalError.value = message;
  },
);

const triggerLogoSelection = async (): Promise<void> => {
  try {
    const file = await pickSingleImage('colla-logo');
    if (!file) return;

    const validationError = validateLogoFile(file);
    if (validationError) {
      clearObjectPreview();
      logoError.value = validationError;
      return;
    }

    clearObjectPreview();
    logoError.value = '';
    removeLogo.value = false;
    pendingLogoFile.value = file;
    logoPreviewUrl.value = URL.createObjectURL(file);
  } catch (err: unknown) {
    logoError.value = err instanceof Error ? err.message : sharedCa.feedback.imageLoadError;
  }
};

const handleResetLogo = (): void => {
  clearObjectPreview();
  logoError.value = '';
  removeLogo.value = true;
};

const selectColorPreset = (hex: string): void => {
  primaryColor.value = hex;
  errors.primary_color = '';
};

const onColorPickerInput = (event: Event): void => {
  const target = event.target as HTMLInputElement;
  primaryColor.value = target.value.toLowerCase();
  errors.primary_color = '';
};

const handleClose = (): void => {
  clearObjectPreview();
  emit('update:isOpen', false);
  emit('close');
};

const handleSubmit = (): void => {
  if (!validate() || logoError.value) {
    if (generalError.value || logoError.value) {
      showErrorToast(generalError.value || logoError.value);
    }
    return;
  }

  emit('save', {
    colla_name: collaName.value.trim(),
    primary_color: normalizedPreviewColor.value,
    colla_logo: pendingLogoFile.value,
    remove_logo: removeLogo.value && !pendingLogoFile.value,
  });
};

onUnmounted(() => {
  clearObjectPreview();
});
</script>

<template>
  <ion-modal :is-open="isOpen" class="c-edit-branding-modal" @did-dismiss="handleClose">
    <ion-content class="c-edit-branding-modal__content" :style="{ '--cl-primary': normalizedPreviewColor }">
      <div class="c-edit-branding-modal__inner">
        <header class="c-edit-branding-modal__header">
          <h2 class="c-edit-branding-modal__title">{{ t('adminUsers.branding.modalTitle') }}</h2>
          <button
            type="button"
            class="c-edit-branding-modal__close"
            data-testid="close-branding-modal-btn"
            :aria-label="t('common.close')"
            @click="handleClose"
          >
            <ion-icon :icon="iconClose" aria-hidden="true" />
          </button>
        </header>

        <div class="c-edit-branding-modal__preview">
          <img
            :src="currentLogoSrc"
            :alt="collaName || DEFAULT_BRANDING.colla_name"
            :class="[
              'c-edit-branding-modal__preview-logo',
              { 'c-edit-branding-modal__preview-logo--default': isDefaultLogoActive },
            ]"
            width="240"
            height="100"
          />
          <p class="c-edit-branding-modal__preview-name">{{ collaName || DEFAULT_BRANDING.colla_name }}</p>
        </div>

        <form class="c-edit-branding-modal__form" novalidate @submit.prevent="handleSubmit">
          <div class="c-edit-branding-modal__fields">
            <div class="c-edit-branding-modal__logo-field">
            <div class="c-edit-branding-modal__logo-controls">
              <AppButton type="button" variant="outline-light" :disabled="isSaving" @click="triggerLogoSelection">
                {{ t('adminUsers.branding.changeLogo') }}
              </AppButton>
              <button
                v-if="hasCustomOrSavedLogo"
                type="button"
                class="c-edit-branding-modal__logo-reset"
                data-testid="reset-branding-logo-btn"
                :disabled="isSaving"
                @click="handleResetLogo"
              >
                {{ t('adminUsers.branding.resetLogo') }}
              </button>
            </div>
            <p v-if="pendingLogoFile" class="c-edit-branding-modal__logo-meta">{{ pendingLogoFile.name }}</p>
            <p v-if="logoError" class="c-edit-branding-modal__field-error" role="alert">{{ logoError }}</p>
          </div>

          <AppInput
            id="admin-colla-name"
            :ref="registerInput('colla_name')"
            v-model="collaName"
            v-model:error="errors.colla_name"
            type="text"
            :label="t('adminUsers.branding.collaNameLabel')"
            :placeholder="t('adminUsers.branding.collaNamePlaceholder')"
            :required="true"
            :disabled="isSaving"
            :validator="validateCollaName"
          />

          <div class="c-edit-branding-modal__color-field">
            <fieldset class="c-edit-branding-modal__color-presets">
              <legend class="u-visually-hidden">{{ t('adminUsers.branding.presetsAriaLabel') }}</legend>
              <button
                v-for="preset in BRANDING_COLOR_PRESETS"
                :key="preset.hex"
                type="button"
                :class="[
                  'c-edit-branding-modal__color-preset',
                  { 'c-edit-branding-modal__color-preset--active': normalizedPreviewColor === preset.hex },
                ]"
                :style="{ backgroundColor: preset.hex }"
                :title="`${preset.label} (${preset.hex})`"
                :aria-label="`${preset.label} (${preset.hex})`"
                :aria-pressed="normalizedPreviewColor === preset.hex"
                :disabled="isSaving"
                @click="selectColorPreset(preset.hex)"
              ></button>
            </fieldset>
            <AppInput
              id="admin-primary-color"
              :ref="registerInput('primary_color')"
              v-model="primaryColor"
              v-model:error="errors.primary_color"
              type="text"
              :label="t('adminUsers.branding.hexInputLabel')"
              placeholder="#00aae3"
              :required="true"
              :disabled="isSaving"
              :validator="validatePrimaryColor"
            >
              <template #prefix>
                <input
                  id="admin-primary-color-picker"
                  type="color"
                  class="c-edit-branding-modal__color-picker"
                  :value="normalizedPreviewColor"
                  :disabled="isSaving"
                  :aria-label="t('adminUsers.branding.colorPickerAriaLabel')"
                  @input="onColorPickerInput"
                />
              </template>
            </AppInput>
          </div>
          </div>

          <ModalActionFooter
            :submit-label="isSaving ? t('adminUsers.branding.savingAction') : t('adminUsers.branding.saveAction')"
            :is-loading="isSaving"
            cancel-test-id="cancel-branding-btn"
            submit-test-id="save-branding-btn"
            @cancel="handleClose"
          />
        </form>
      </div>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="light" />
  </ion-modal>
</template>

<style lang="scss" src="./EditBrandingModal.scss"></style>
