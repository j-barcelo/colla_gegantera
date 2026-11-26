<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { pathFilterList } from '../../icons';
import type { FilterDropdownOption } from '../../types/common';

interface Props {
  modelValue: string;
  options: FilterDropdownOption[];
  fallbackLabel?: string;
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  fallbackLabel: '',
  ariaLabel: '',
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

const handleDocumentClick = (event: Event): void => {
  if (!isOpen.value || !rootRef.value) return;

  const target = event.target as Node | null;
  if (target && !rootRef.value.contains(target)) {
    closeMenu();
  }
};

const handleDocumentKeydown = (event: KeyboardEvent): void => {
  if (isOpen.value && event.key === 'Escape') {
    closeMenu();
  }
};

onMounted(() => {
  if (typeof document === 'undefined') return;
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleDocumentKeydown);
});

onUnmounted(() => {
  if (typeof document === 'undefined') return;
  document.removeEventListener('click', handleDocumentClick);
  document.removeEventListener('keydown', handleDocumentKeydown);
});
</script>

<template>
  <div ref="rootRef" class="c-filter-dropdown">
    <button
      type="button"
      class="c-filter-dropdown__trigger"
      :aria-expanded="isOpen"
      :aria-label="ariaLabel || undefined"
      aria-haspopup="listbox"
      @click="toggleMenu"
    >
      <svg class="c-filter-dropdown__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
        <path :d="pathFilterList" />
      </svg>
      <span class="c-filter-dropdown__label">{{ activeLabel }}</span>
    </button>

    <ul v-if="isOpen" class="c-filter-dropdown__menu" role="listbox">
      <li
        v-for="option in options"
        :key="option.id"
        class="c-filter-dropdown__item"
        :class="{ 'c-filter-dropdown__item--active': modelValue === option.id }"
        role="option"
        :aria-selected="modelValue === option.id"
      >
        <button
          type="button"
          class="c-filter-dropdown__option"
          :data-filter-id="option.id"
          @click="selectOption(option.id)"
        >
          {{ option.label }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" src="./AppFilterDropdown.scss"></style>
