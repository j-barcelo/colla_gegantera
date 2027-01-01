<script setup lang="ts">
import { pickSingleImage } from '@/core/services/imagePicker';
import { IonIcon } from '@ionic/vue';
import { AppButton, iconDelete, iconPhotoCamera, useNotification, t } from '@shared';

interface Props {
  previewUrl?: string;
  disabled?: boolean;
}

withDefaults(defineProps<Props>(), {
  previewUrl: '',
  disabled: false,
});

const emit = defineEmits<{
  'select-file': [file: File];
  remove: [];
}>();

const { notify } = useNotification();

const triggerPicker = async (): Promise<void> => {
  try {
    const file = await pickSingleImage('poster');
    if (file) emit('select-file', file);
  } catch (err: unknown) {
    notify({
      variant: 'danger',
      message: err instanceof Error ? err.message : t('feedback.imageLoadError'),
    });
  }
};
</script>

<template>
  <div class="c-event-poster-field" :class="{ 'c-event-poster-field--has-preview': Boolean(previewUrl) }">
    <template v-if="previewUrl">
      <div class="c-event-poster-field__frame">
        <img :src="previewUrl" :alt="t('events.createModal.posterAlt')" class="c-event-poster-field__img" />
        <img :src="previewUrl" alt="" aria-hidden="true" class="c-event-poster-field__backdrop" />
      </div>
      <div class="c-event-poster-field__actions">
        <AppButton type="button" variant="outline-light" :disabled="disabled" @click="triggerPicker">
          <ion-icon :icon="iconPhotoCamera" class="c-event-poster-field__action-icon" aria-hidden="true" />
          <span>{{ t('events.createModal.changePoster') }}</span>
        </AppButton>
        <AppButton
          type="button"
          variant="outline-light"
          data-testid="remove-poster-btn"
          :disabled="disabled"
          @click="emit('remove')"
        >
          <ion-icon :icon="iconDelete" class="c-event-poster-field__action-icon" aria-hidden="true" />
          <span>{{ t('events.createModal.removePoster') }}</span>
        </AppButton>
      </div>
    </template>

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
