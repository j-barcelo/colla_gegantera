<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useOverlayClose } from '../../../core/composables/useOverlayClose';
import { pathKeyboardArrowDown } from '../../../core/icons';
import type { FormOption } from '../../../core/types/common';

export type SelectOption = FormOption;

interface Props {
  modelValue: string;
  id: string;
  name?: string;
  label?: string;
  showLabel?: boolean;
  options: SelectOption[];
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  name: '',
  label: '',
  showLabel: false,
  disabled: false,
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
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
  <div ref="rootRef" class="c-select">
    <div
      class="c-input c-select__field"
      :class="{ 'c-input--labeled': showLabel && !!label, 'c-select__field--open': isDesktop && isOpen }"
    >
      <label :for="id" :class="showLabel && label ? 'c-input__label' : 'u-visually-hidden'">
        {{ label }}
      </label>

      <div class="c-input__row">
        <template v-if="isDesktop">
          <input type="hidden" :name="name || id" :value="modelValue" />
          <button
            :id="id"
            type="button"
            class="c-input__control c-select__trigger"
            :disabled="disabled"
            :aria-expanded="isOpen"
            @click="toggleMenu"
          >
            <span class="c-select__value">
              {{ activeOption?.label ?? '' }}
              <span v-if="activeOption?.note" class="c-select__note">({{ activeOption.note }})</span>
            </span>
          </button>
        </template>

        <select
          v-else
          :id="id"
          :name="name || id"
          class="c-input__control c-select__control"
          :value="modelValue"
          :disabled="disabled"
          @change="onNativeChange"
        >
          <option v-for="option in options" :key="option.value" :value="option.value">
            {{ option.note ? `${option.label} (${option.note})` : option.label }}
          </option>
        </select>

        <svg
          class="c-select__icon"
          :class="{ 'c-select__icon--open': isOpen }"
          viewBox="0 -960 960 960"
          fill="currentColor"
          aria-hidden="true"
        >
          <path :d="pathKeyboardArrowDown" />
        </svg>
      </div>
    </div>

    <ul v-if="isDesktop && isOpen" class="c-select__menu" :aria-label="label || undefined">
      <li v-for="option in options" :key="option.value" class="c-select__item">
        <button
          type="button"
          class="c-select__option"
          :class="{ 'c-select__option--active': modelValue === option.value }"
          :aria-current="modelValue === option.value ? 'true' : undefined"
          @click="selectOption(option.value)"
        >
          {{ option.label }}
          <span v-if="option.note" class="c-select__note">({{ option.note }})</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" src="./AppSelect.scss"></style>
