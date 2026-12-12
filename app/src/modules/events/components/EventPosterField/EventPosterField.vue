<script setup lang="ts">
import { pickSingleImage } from '@/core/services/imagePicker';
import { IonIcon } from '@ionic/vue';
import { AppButton, iconPhotoCamera, sharedCa, useNotification } from '@shared';
import { useI18n } from 'vue-i18n';

interface Props {
  id?: string;
  label: string;
  previewUrl?: string;
  disabled?: boolean;
}

withDefaults(defineProps<Props>(), {
  id: 'event-poster-input',
  previewUrl: '',
  disabled: false,
});

const emit = defineEmits<{
  'select-file': [file: File];
  remove: [];
}>();

const { t } = useI18n();
const { notify } = useNotification();

const triggerPicker = async (): Promise<void> => {
  try {
    const file = await pickSingleImage('poster');
    if (file) emit('select-file', file);
  } catch (err: unknown) {
    notify({
      variant: 'danger',
      message: err instanceof Error ? err.message : sharedCa.feedback.imageLoadError,
    });
  }
};
</script>

<template>
  <div class="c-event-poster-field">
    <div v-if="previewUrl" class="c-event-poster-field__preview">
      <img :src="previewUrl" :alt="t('events.createModal.posterAlt')" class="c-event-poster-field__img" />
      <div class="c-event-poster-field__actions">
        <AppButton type="button" variant="outline-light" :disabled="disabled" @click="triggerPicker">
          {{ t('events.createModal.changePoster') }}
        </AppButton>
        <AppButton
          type="button"
          variant="outline-light"
          data-testid="remove-poster-btn"
          :disabled="disabled"
          @click="emit('remove')"
        >
          {{ t('events.createModal.removePoster') }}
        </AppButton>
      </div>
    </div>

    <AppButton
      v-else
      type="button"
      variant="outline-light"
      class="c-event-poster-field__upload-btn"
      data-testid="upload-poster-btn"
      :disabled="disabled"
      @click="triggerPicker"
    >
      <ion-icon :icon="iconPhotoCamera" aria-hidden="true" />
      <span>{{ t('events.createModal.uploadPoster') }}</span>
    </AppButton>
  </div>
</template>

<style lang="scss" src="./EventPosterField.scss"></style>
