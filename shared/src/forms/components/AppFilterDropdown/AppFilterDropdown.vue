<script setup lang="ts">
import { computed, ref } from 'vue';
import { useOverlayClose } from '../../../core/composables/useOverlayClose';
import { pathFilterList } from '../../../core/icons';
import type { FilterDropdownOption } from '../../../core/types/common';

interface Props {
  modelValue: string;
  options: FilterDropdownOption[];
  fallbackLabel?: string;
  ariaLabel?: string;
  variant?: 'light' | 'dark';
}

const props = withDefaults(defineProps<Props>(), {
  fallbackLabel: '',
  ariaLabel: '',
  variant: 'light',
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

const rootRef = ref<HTMLElement | null>(null);
const isOpen = ref(false);

const activeLabel = computed(
  () => props.options.find((option) => option.id === props.modelValue)?.label ?? props.fallbackLabel,
);

const toggleMenu = (): void => {
  isOpen.value = !isOpen.value;
};

const closeMenu = (): void => {
  isOpen.value = false;
};

const selectOption = (id: string): void => {
  emit('update:modelValue', id);
  closeMenu();
};

useOverlayClose(rootRef, isOpen, closeMenu);
</script>

<template>
  <div ref="rootRef" class="c-filter-dropdown" :class="`c-filter-dropdown--${variant}`">
    <button
      type="button"
      class="c-filter-dropdown__trigger"
      :aria-expanded="isOpen"
      :aria-label="ariaLabel || undefined"
      @click="toggleMenu"
    >
      <svg class="c-filter-dropdown__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
        <path :d="pathFilterList" />
      </svg>
      <span class="c-filter-dropdown__label">{{ activeLabel }}</span>
    </button>

    <ul v-if="isOpen" class="c-filter-dropdown__menu">
      <li
        v-for="option in options"
        :key="option.id"
        class="c-filter-dropdown__item"
        :class="{ 'c-filter-dropdown__item--active': modelValue === option.id }"
      >
        <button
          type="button"
          class="c-filter-dropdown__option"
          :data-filter-id="option.id"
          :aria-current="modelValue === option.id ? 'true' : undefined"
          @click="selectOption(option.id)"
        >
          {{ option.label }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" src="./AppFilterDropdown.scss"></style>
