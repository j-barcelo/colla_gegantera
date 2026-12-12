<script setup lang="ts">
import { pickSingleImage } from '@/core/services/imagePicker';
import { IonIcon } from '@ionic/vue';
import { iconEdit, resolveStorageUrl, sharedCa, useNotification } from '@shared';
import defaultAvatar from '@shared/assets/images/default-avatar.svg';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  src?: string | null;
  alt?: string;
  size?: 'sm' | 'md' | 'xl';
  editable?: boolean;
  disabled?: boolean;
}

const { t } = useI18n();
const { notify } = useNotification();

const props = withDefaults(defineProps<Props>(), {
  src: null,
  alt: '',
  size: 'xl',
  editable: false,
  disabled: false,
});

const resolvedAlt = computed(() => props.alt || t('profile.header.defaultAvatarAlt'));

const emit = defineEmits<{
  selectFile: [file: File];
}>();

const resolvedSrc = computed(() => resolveStorageUrl(props.src) || defaultAvatar);

const openFilePicker = async (): Promise<void> => {
  if (props.disabled) return;

  try {
    const file = await pickSingleImage('avatar');
    if (file) emit('selectFile', file);
  } catch (err: unknown) {
    notify({
      variant: 'danger',
      message: err instanceof Error ? err.message : sharedCa.feedback.imageLoadError,
    });
  }
};

defineExpose({
  openFilePicker,
});
</script>

<template>
  <div class="c-user-avatar" :class="`c-user-avatar--${size}`">
    <img :src="resolvedSrc" :alt="resolvedAlt" class="c-user-avatar__img" />

    <template v-if="editable">
      <button
        type="button"
        class="c-user-avatar__edit-badge"
        data-testid="edit-avatar-badge"
        :aria-label="t('profile.header.changeAvatarAriaLabel')"
        :disabled="disabled"
        @click="openFilePicker"
      >
        <ion-icon class="c-user-avatar__edit-icon" :icon="iconEdit" aria-hidden="true" />
      </button>
    </template>
  </div>
</template>

<style lang="scss" src="./UserAvatar.scss"></style>
