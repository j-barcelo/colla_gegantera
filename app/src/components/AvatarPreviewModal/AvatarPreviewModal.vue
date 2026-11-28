<script setup lang="ts">
import UserAvatar from '@/components/UserAvatar/UserAvatar.vue';
import { useModalSystemBars } from '@/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/services/systemBars';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import { AppAlert, AppButton, iconClose } from '@shared';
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
useModalSystemBars(() => props.isOpen, 'avatar-preview-modal', SYSTEM_BAR_THEMES.darkBars);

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
          <AppAlert v-if="errorMessage" variant="danger">
            {{ errorMessage }}
          </AppAlert>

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

          <div class="c-avatar-preview-modal__actions">
            <AppButton
              type="button"
              variant="outline-light"
              data-testid="cancel-btn"
              :disabled="isLoading"
              @click="handleClose"
            >
              {{ t('common.cancel') }}
            </AppButton>
            <AppButton
              type="button"
              variant="outline-light"
              data-testid="confirm-save-btn"
              :disabled="isLoading"
              @click="emit('confirm')"
            >
              {{ isLoading ? t('profile.modals.saving') : t('profile.modals.saveAvatar') }}
            </AppButton>
          </div>
        </div>
      </div>
    </ion-content>
  </ion-modal>
</template>

<style lang="scss" src="./AvatarPreviewModal.scss"></style>
