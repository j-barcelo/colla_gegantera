<script setup lang="ts">
import { pathCheck, pathRemove } from '../../../core/icons';

interface Props {
  id?: string;
  label?: string;
  variant?: 'dark' | 'light';
  indeterminate?: boolean;
}

withDefaults(defineProps<Props>(), {
  id: undefined,
  label: '',
  variant: 'dark',
  indeterminate: false,
});

const model = defineModel<boolean>({ required: true });
</script>

<template>
  <label :for="id" class="c-app-checkbox" :class="`c-app-checkbox--${variant}`">
    <input
      :id="id"
      v-model="model"
      type="checkbox"
      :indeterminate="indeterminate"
      class="c-app-checkbox__input"
    />
    <span
      class="c-app-checkbox__box"
      :class="{ 'c-app-checkbox__box--checked': model || indeterminate }"
      aria-hidden="true"
    >
      <svg
        v-if="model || indeterminate"
        class="c-app-checkbox__icon"
        viewBox="0 -960 960 960"
        fill="currentColor"
      >
        <path :d="indeterminate && !model ? pathRemove : pathCheck" />
      </svg>
    </span>
    <span v-if="label" class="c-app-checkbox__label">{{ label }}</span>
  </label>
</template>

<style lang="scss" src="./AppCheckbox.scss"></style>
