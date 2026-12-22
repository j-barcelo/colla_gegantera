<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useOverlayClose } from '../../../../core/composables/useOverlayClose';
import { pathCheck, pathClose, pathRemove } from '../../../../core/icons';
import { sharedCa } from '../../../../locales/ca';
import type { AttendanceStatus } from '../../types/events';

interface Props {
  status: AttendanceStatus;
  choosing?: boolean;
  disabled?: boolean;
  toggleTestId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  choosing: undefined,
  disabled: false,
  toggleTestId: 'attendance-toggle-btn',
});

const emit = defineEmits<{
  'select-status': [status: AttendanceStatus];
  'update:choosing': [value: boolean];
}>();

const rootRef = ref<HTMLElement | null>(null);
const isChoosing = ref(props.choosing ?? false);

const setChoosing = (value: boolean): void => {
  isChoosing.value = value;
  emit('update:choosing', value);
};

watch(
  () => props.choosing,
  (value) => {
    if (value !== undefined) {
      isChoosing.value = value;
    }
  },
);

watch(
  () => props.status,
  () => {
    setChoosing(false);
  },
);

const primaryIconPath = computed(() => {
  if (props.status === 'confirmed') return pathCheck;
  if (props.status === 'declined') return pathClose;
  return pathRemove;
});

const primaryAriaLabel = computed(() => {
  if (props.status === 'confirmed') return sharedCa.events.confirmedAriaLabel;
  if (props.status === 'declined') return sharedCa.events.declinedAriaLabel;
  return sharedCa.events.pendingAriaLabel;
});

const handlePrimaryClick = (): void => {
  if (props.disabled) return;

  if (props.status === 'pending') {
    setChoosing(true);
    return;
  }

  emit('select-status', 'pending');
};

const handleOptionSelect = (status: 'confirmed' | 'declined'): void => {
  if (props.disabled) return;
  setChoosing(false);
  emit('select-status', status);
};

useOverlayClose(rootRef, isChoosing, () => setChoosing(false), { capture: true });
</script>

<template>
  <div ref="rootRef" class="c-attendance-toggle">
    <button
      v-if="!isChoosing"
      type="button"
      class="c-attendance-toggle__btn"
      :class="[`c-attendance-toggle__btn--${status}`, { 'c-attendance-toggle__btn--disabled': disabled }]"
      :disabled="disabled"
      :data-testid="toggleTestId"
      :aria-pressed="status === 'confirmed'"
      :aria-expanded="!disabled && status === 'pending' ? false : undefined"
      :aria-label="primaryAriaLabel"
      @click.stop="handlePrimaryClick"
    >
      <svg class="c-attendance-toggle__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
        <path :d="primaryIconPath" />
      </svg>
    </button>

    <div v-else class="c-attendance-toggle__options">
      <button
        type="button"
        class="c-attendance-toggle__btn c-attendance-toggle__btn--option"
        data-testid="attendance-confirm-btn"
        :aria-label="sharedCa.events.confirmOptionAriaLabel"
        @click.stop="handleOptionSelect('confirmed')"
      >
        <svg class="c-attendance-toggle__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
          <path :d="pathCheck" />
        </svg>
      </button>

      <button
        type="button"
        class="c-attendance-toggle__btn c-attendance-toggle__btn--option"
        data-testid="attendance-decline-btn"
        :aria-label="sharedCa.events.declineOptionAriaLabel"
        @click.stop="handleOptionSelect('declined')"
      >
        <svg class="c-attendance-toggle__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
          <path :d="pathClose" />
        </svg>
      </button>
    </div>
  </div>
</template>

<style lang="scss" src="./AttendanceToggle.scss"></style>
