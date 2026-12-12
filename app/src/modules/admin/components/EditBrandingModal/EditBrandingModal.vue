<script setup lang="ts">
import ModalActionFooter from '@/core/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useErrorToast } from '@/core/composables/useErrorToast';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import {
  BrandingForm,
  DEFAULT_BRANDING,
  iconClose,
  isValidHexColor,
  type BrandingConfig,
  type UpdateBrandingPayload,
} from '@shared';
import { computed, ref, watch } from 'vue';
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

const brandingFormRef = ref<InstanceType<typeof BrandingForm> | null>(null);
const collaName = ref(DEFAULT_BRANDING.colla_name);
const primaryColor = ref(DEFAULT_BRANDING.primary_color);
const collaNameError = ref('');
const primaryColorError = ref('');
const pendingLogoFile = ref<File | null>(null);
const logoError = ref('');

const normalizedPreviewColor = computed(() =>
  isValidHexColor(primaryColor.value) ? primaryColor.value.trim().toLowerCase() : DEFAULT_BRANDING.primary_color,
);

const initForm = (): void => {
  brandingFormRef.value?.clearLogoState();
  collaNameError.value = '';
  primaryColorError.value = '';
  logoError.value = '';
  pendingLogoFile.value = null;
  collaName.value = props.branding.colla_name || DEFAULT_BRANDING.colla_name;
  primaryColor.value = props.branding.primary_color || DEFAULT_BRANDING.primary_color;
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) initForm();
  },
  { immediate: true },
);

const onLogoChange = (file: File | null): void => {
  pendingLogoFile.value = file;
};

const handleClose = (): void => {
  brandingFormRef.value?.clearLogoState();
  emit('update:isOpen', false);
  emit('close');
};

const handleSubmit = (): void => {
  if (!brandingFormRef.value?.validate()) {
    if (props.errorMessage || logoError.value) {
      showErrorToast(props.errorMessage || logoError.value);
    }
    return;
  }

  emit('save', {
    colla_name: collaName.value.trim(),
    primary_color: normalizedPreviewColor.value,
    colla_logo: pendingLogoFile.value,
    remove_logo: false,
  });
};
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

        <form class="c-edit-branding-modal__form" novalidate @submit.prevent="handleSubmit">
          <div class="c-edit-branding-modal__fields">
            <BrandingForm
              ref="brandingFormRef"
              v-model:colla-name="collaName"
              v-model:primary-color="primaryColor"
              v-model:colla-name-error="collaNameError"
              v-model:primary-color-error="primaryColorError"
              v-model:logo-error="logoError"
              id-prefix="admin"
              :existing-logo-url="branding.logo_url"
              :disabled="isSaving"
              :show-preview="true"
              :change-logo-label="t('adminUsers.branding.changeLogo')"
              :colla-name-label="t('adminUsers.branding.collaNameLabel')"
              :colla-name-placeholder="t('adminUsers.branding.collaNamePlaceholder')"
              :presets-aria-label="t('adminUsers.branding.presetsAriaLabel')"
              :hex-input-label="t('adminUsers.branding.hexInputLabel')"
              :color-picker-aria-label="t('adminUsers.branding.colorPickerAriaLabel')"
              @logo-change="onLogoChange"
            />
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
