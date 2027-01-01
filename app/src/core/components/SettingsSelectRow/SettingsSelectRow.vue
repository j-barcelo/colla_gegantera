<script setup lang="ts">
import { pathChevronRight, useCustomSelect, type SelectOption } from '@shared';

interface Props {
  id: string;
  label: string;
  modelValue: string;
  options: SelectOption[];
  variant?: 'light' | 'responsive-light';
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'light',
  disabled: false,
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const {
  rootRef,
  isOpen,
  useCustomMenu: isDesktop,
  activeOption,
  toggleMenu,
  selectOption,
  onNativeChange,
} = useCustomSelect({
  modelValue: () => props.modelValue,
  options: () => props.options,
  disabled: () => props.disabled,
  onSelect: (value) => emit('update:modelValue', value),
});
</script>

<template>
  <div ref="rootRef" class="c-settings-select-row">
    <button
      v-if="isDesktop"
      :id="id"
      type="button"
      class="c-settings-select-row__trigger"
      :class="`c-settings-select-row__trigger--${variant}`"
      :disabled="disabled"
      :aria-expanded="isOpen"
      @click="toggleMenu"
    >
      <span class="c-settings-select-row__label">{{ label }}</span>
      <span class="c-settings-select-row__meta">
        <span class="c-settings-select-row__value">
          {{ activeOption?.label ?? '' }}
          <span v-if="activeOption?.note" class="c-settings-select-row__note">({{ activeOption.note }})</span>
        </span>
        <svg
          class="c-settings-select-row__chevron"
          :class="{ 'c-settings-select-row__chevron--open': isOpen }"
          viewBox="0 -960 960 960"
          fill="currentColor"
          aria-hidden="true"
        >
          <path :d="pathChevronRight" />
        </svg>
      </span>
    </button>

    <div v-else class="c-settings-select-row__trigger" :class="`c-settings-select-row__trigger--${variant}`">
      <span class="c-settings-select-row__label" aria-hidden="true">{{ label }}</span>
      <span class="c-settings-select-row__meta" aria-hidden="true">
        <span class="c-settings-select-row__value">
          {{ activeOption?.label ?? '' }}
          <span v-if="activeOption?.note" class="c-settings-select-row__note">({{ activeOption.note }})</span>
        </span>
        <svg class="c-settings-select-row__chevron" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
          <path :d="pathChevronRight" />
        </svg>
      </span>

      <select
        :id="id"
        :aria-label="label"
        class="c-settings-select-row__native"
        :value="modelValue"
        :disabled="disabled"
        @change="onNativeChange"
      >
        <option v-for="option in options" :key="option.value" :value="option.value">
          {{ option.note ? `${option.label} (${option.note})` : option.label }}
        </option>
      </select>
    </div>

    <ul v-if="isDesktop && isOpen" class="c-settings-select-row__menu" :aria-label="label">
      <li v-for="option in options" :key="option.value" class="c-settings-select-row__item">
        <button
          type="button"
          class="c-settings-select-row__option"
          :class="{ 'c-settings-select-row__option--active': modelValue === option.value }"
          :aria-current="modelValue === option.value ? 'true' : undefined"
          @click="selectOption(option.value)"
        >
          {{ option.label }}
          <span v-if="option.note" class="c-settings-select-row__option-note">({{ option.note }})</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" src="./SettingsSelectRow.scss"></style>
