<script setup lang="ts">
import { pathChevronRight, useOverlayClose, type SelectOption } from '@shared';
import { computed, onMounted, onUnmounted, ref } from 'vue';

interface Props {
  id: string;
  label: string;
  modelValue: string;
  options: SelectOption[];
  variant?: 'light' | 'dark';
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'light',
  disabled: false,
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const rootRef = ref<HTMLElement | null>(null);
const isOpen = ref(false);
const isDesktop = ref(false);

const activeOption = computed(() => props.options.find((option) => option.value === props.modelValue) ?? null);

let mediaQuery: MediaQueryList | null = null;

const updateIsDesktop = (): void => {
  isDesktop.value = Boolean(mediaQuery?.matches);
  if (!isDesktop.value) isOpen.value = false;
};

onMounted(() => {
  if (typeof window === 'undefined') return;
  mediaQuery = window.matchMedia?.('(hover: hover) and (pointer: fine)') ?? null;
  if (!mediaQuery) return;
  updateIsDesktop();
  mediaQuery.addEventListener('change', updateIsDesktop);
});

onUnmounted(() => {
  mediaQuery?.removeEventListener('change', updateIsDesktop);
});

const toggleMenu = (): void => {
  if (props.disabled) return;
  isOpen.value = !isOpen.value;
};

const closeMenu = (): void => {
  isOpen.value = false;
};

const selectOption = (value: string): void => {
  emit('update:modelValue', value);
  closeMenu();
};

const onNativeChange = (event: Event): void => {
  const target = event.target as HTMLSelectElement;
  emit('update:modelValue', target.value);
};

useOverlayClose(rootRef, isOpen, closeMenu);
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
      <span class="c-settings-select-row__label">{{ label }}</span>
      <span class="c-settings-select-row__meta">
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
