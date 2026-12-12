<script setup lang="ts">
import ModalActionFooter from '@/core/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import UserAvatar from '@/core/components/UserAvatar/UserAvatar.vue';
import { useErrorToast } from '@/core/composables/useErrorToast';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import { AppButton, iconClose } from '@shared';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
  previewUrl: string;
  altText?: string;
  isLoading?: boolean;
  errorMessage?: string;
}

const { t } = useI18n();

const props = withDefaults(defineProps<Props>(), {
  altText: '',
  isLoading: false,
  errorMessage: '',
});

const resolvedAlt = computed(() => props.altText || t('profile.modals.defaultAvatarPreviewAlt'));
useModalSystemBars(() => props.isOpen, 'avatar-preview-modal', SYSTEM_BAR_THEMES.profileBars);
useErrorToast(() => props.errorMessage);

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  close: [];
  'change-file': [];
  confirm: [];
}>();

const handleClose = (): void => {
  emit('update:isOpen', false);
  emit('close');
};
</script>

<template>
  <ion-modal :is-open="isOpen" class="c-avatar-preview-modal" @did-dismiss="handleClose">
    <ion-content class="c-avatar-preview-modal__content">
      <div class="c-avatar-preview-modal__inner">
        <header class="c-avatar-preview-modal__header">
          <h2 id="avatar-modal-title" class="c-avatar-preview-modal__title">
            {{ t('profile.modals.avatarPreviewTitle') }}
          </h2>
          <button
            type="button"
            class="c-avatar-preview-modal__close"
            data-testid="close-modal-btn"
            :aria-label="t('common.close')"
            @click="handleClose"
          >
            <ion-icon :icon="iconClose" aria-hidden="true" />
          </button>
        </header>

        <div class="c-avatar-preview-modal__body">
          <div class="c-avatar-preview-modal__fields">
            <div class="c-avatar-preview-modal__preview-wrap">
              <UserAvatar :src="previewUrl" :alt="resolvedAlt" size="xl" />
              <AppButton
                type="button"
                variant="outline-light"
                data-testid="change-file-btn"
                :disabled="isLoading"
                @click="emit('change-file')"
              >
                {{ t('profile.modals.chooseAnotherImage') }}
              </AppButton>
            </div>
          </div>

          <ModalActionFooter
            :submit-label="isLoading ? t('profile.modals.saving') : t('profile.modals.saveAvatar')"
            submit-type="button"
            :is-loading="isLoading"
            submit-test-id="confirm-save-btn"
            @cancel="handleClose"
            @submit="emit('confirm')"
          />
        </div>
      </div>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="light" />
  </ion-modal>
</template>

<style lang="scss" src="./AvatarPreviewModal.scss"></style>
