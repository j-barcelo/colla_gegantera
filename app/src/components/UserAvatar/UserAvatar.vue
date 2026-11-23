<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { iconEdit, resolveStorageUrl } from '@shared';
import defaultAvatar from '@shared/assets/images/default-avatar.svg';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  src?: string | null;
  alt?: string;
  size?: 'sm' | 'md' | 'xl';
  editable?: boolean;
  disabled?: boolean;
}

const { t } = useI18n();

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

const fileInputRef = ref<HTMLInputElement | null>(null);

const resolvedSrc = computed(() => resolveStorageUrl(props.src) || defaultAvatar);

const openFilePicker = (): void => {
  if (props.disabled) return;
  fileInputRef.value?.click();
};

const onFileChange = (event: Event): void => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';

  if (file) emit('selectFile', file);
};

defineExpose({
  openFilePicker,
});
</script>

<template>
  <div class="c-user-avatar" :class="`c-user-avatar--${size}`">
    <img :src="resolvedSrc" :alt="resolvedAlt" class="c-user-avatar__img" />

    <template v-if="editable">
      <input
        ref="fileInputRef"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="u-visually-hidden"
        :aria-label="t('profile.header.selectAvatarAriaLabel')"
        :disabled="disabled"
        @change="onFileChange"
      />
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
