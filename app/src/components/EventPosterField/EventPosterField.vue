<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { AppButton, iconPhotoCamera } from '@shared';
import { ref } from 'vue';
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
const inputRef = ref<HTMLInputElement | null>(null);

const triggerPicker = (): void => {
  inputRef.value?.click();
};

const onFileChange = (event: Event): void => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) emit('select-file', file);
};
</script>

<template>
  <div class="c-event-poster-field">
    <label :for="id" class="c-event-poster-field__label">{{ label }}</label>
    <input
      :id="id"
      ref="inputRef"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      class="u-visually-hidden"
      data-testid="create-event-poster-input"
      :disabled="disabled"
      @change="onFileChange"
    />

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
