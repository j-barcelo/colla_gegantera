<script setup lang="ts">
import { ref } from 'vue';
import { pathUpload } from '../../../core/icons';
import AppButton, { type ButtonVariant } from '../../../ui/AppButton/AppButton.vue';

interface Props {
  id: string;
  label: string;
  buttonLabel: string;
  name?: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  buttonVariant?: ButtonVariant;
}

withDefaults(defineProps<Props>(), {
  name: undefined,
  accept: undefined,
  multiple: false,
  disabled: false,
  buttonVariant: 'outline-light',
});

const emit = defineEmits<{
  (e: 'change', files: File[]): void;
}>();

const inputRef = ref<HTMLInputElement | null>(null);

const open = (): void => {
  inputRef.value?.click();
};

const clear = (): void => {
  if (inputRef.value) inputRef.value.value = '';
};

const onFileChange = (event: Event): void => {
  const input = event.target as HTMLInputElement;
  emit('change', Array.from(input.files ?? []));
};

defineExpose({
  open,
  clear,
});
</script>

<template>
  <div class="c-file-input">
    <label :for="id" class="u-visually-hidden">{{ label }}</label>
    <input
      :id="id"
      ref="inputRef"
      type="file"
      :name="name"
      :accept="accept"
      :multiple="multiple"
      :disabled="disabled"
      class="u-visually-hidden"
      @change="onFileChange"
    />
    <AppButton type="button" :variant="buttonVariant" :disabled="disabled" :uppercase="false" @click="open">
      <svg class="c-file-input__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
        <path :d="pathUpload" />
      </svg>
      {{ buttonLabel }}
    </AppButton>
  </div>
</template>

<style lang="scss" src="./AppFileInput.scss"></style>
