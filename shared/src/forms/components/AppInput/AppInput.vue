<script setup lang="ts">
import { computed, ref } from 'vue';
import { pathVisibility, pathVisibilityOff } from '../../../core/icons';
import { sharedCa } from '../../../locales/ca';

const AUTOCOMPLETE_MAP: Record<string, string> = {
  name: 'given-name',
  surname: 'family-name',
  address: 'street-address',
  code: 'one-time-code',
};

interface Props {
  modelValue?: string;
  id: string;
  name?: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url' | 'datetime-local' | 'textarea';
  variant?: 'filled' | 'outline';
  showLabel?: boolean;
  floatingLabel?: boolean;
  required?: boolean;
  rows?: number;
  placeholder?: string;
  label?: string;
  icon?: string;
  autocomplete?: string;
  disabled?: boolean;
  error?: string;
  validator?: (value: string) => string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  name: '',
  type: 'text',
  variant: 'filled',
  showLabel: false,
  floatingLabel: false,
  required: false,
  rows: 3,
  placeholder: '',
  label: '',
  icon: '',
  autocomplete: undefined,
  disabled: false,
  error: '',
  validator: undefined,
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'update:error', value: string): void;
}>();

const showPassword = ref(false);
const isTouched = ref(false);
const isFocused = ref(false);
const internalError = ref('');

const isPassword = computed(() => props.type === 'password');
const isTextarea = computed(() => props.type === 'textarea');
const isAutoWidth = computed(() => props.type === 'datetime-local');
const isFloating = computed(() => props.floatingLabel && Boolean(props.label));
const isFloatingActive = computed(() => isFloating.value && (isFocused.value || Boolean(props.modelValue)));
const isFloatingResting = computed(() => isFloating.value && !isFloatingActive.value);
const hasVisibleLabel = computed(() => (props.showLabel || isFloating.value) && Boolean(props.label));
const resolvedType = computed(() => (isPassword.value && showPassword.value ? 'text' : props.type));
const resolvedPlaceholder = computed(() => (isFloatingResting.value ? '' : props.placeholder));
const displayError = computed(() => props.error || internalError.value);
const resolvedAutocomplete = computed(() => props.autocomplete || AUTOCOMPLETE_MAP[props.name || props.id]);

const validate = (valueToValidate = props.modelValue): boolean => {
  isTouched.value = true;

  if (!props.validator) {
    internalError.value = '';
    return true;
  }

  const validationMsg = props.validator(valueToValidate);
  internalError.value = validationMsg;
  return !validationMsg;
};

const onFocus = (): void => {
  isFocused.value = true;
};

const onBlur = (): void => {
  isFocused.value = false;
  validate();
};

const onInput = (event: Event): void => {
  const target = event.target as HTMLInputElement | HTMLTextAreaElement;
  const newValue = target.value;

  emit('update:modelValue', newValue);
  if (props.error) emit('update:error', '');
  if (isTouched.value || internalError.value) validate(newValue);
};

const validateIfTouched = (): void => {
  if (isTouched.value || internalError.value) validate();
};

defineExpose({
  validate,
  validateIfTouched,
});
</script>

<template>
  <div
    class="c-input"
    :class="{
      'c-input--outline': variant === 'outline',
      'c-input--labeled': hasVisibleLabel,
      'c-input--multiline': isTextarea,
      'c-input--auto-width': isAutoWidth,
      'c-input--error': !!displayError,
    }"
  >
    <span v-if="displayError" class="c-input__error">{{ displayError }}</span>
    <label
      :for="id"
      :class="[
        hasVisibleLabel ? 'c-input__label' : 'u-visually-hidden',
        {
          'c-input__label--floating': isFloating,
          'c-input__label--raised': isFloatingActive,
          'c-input__label--with-toggle': isFloatingResting && isPassword,
          'c-input__label--with-prefix': isFloatingResting && Boolean(icon),
        },
      ]"
    >
      {{ label || placeholder
      }}<span v-if="required && hasVisibleLabel" class="c-input__required" aria-hidden="true">*</span>
    </label>
    <div class="c-input__row">
      <svg
        v-if="icon"
        class="c-input__prefix-icon"
        :class="{ 'c-input__prefix-icon--centered': isFloatingResting }"
        viewBox="0 -960 960 960"
        fill="currentColor"
        aria-hidden="true"
      >
        <path :d="icon" />
      </svg>
      <slot name="prefix" />
      <textarea
        v-if="isTextarea"
        :id="id"
        :value="modelValue"
        :name="name || id"
        :rows="rows"
        :placeholder="resolvedPlaceholder"
        :aria-required="required || undefined"
        :aria-invalid="!!displayError"
        class="c-input__control c-input__control--textarea"
        :disabled="disabled"
        @focus="onFocus"
        @blur="onBlur"
        @input="onInput"
      />
      <input
        v-else
        :id="id"
        :value="modelValue"
        :type="resolvedType"
        :name="name || id"
        :autocomplete="resolvedAutocomplete"
        :placeholder="resolvedPlaceholder"
        :aria-required="required || undefined"
        :aria-invalid="!!displayError"
        class="c-input__control"
        :class="{ 'c-input__control--placeholder': isAutoWidth && !modelValue }"
        :disabled="disabled"
        @focus="onFocus"
        @blur="onBlur"
        @input="onInput"
      />
      <slot name="suffix" />
      <button
        v-if="isPassword"
        type="button"
        class="c-input__toggle-pw"
        :class="{ 'c-input__toggle-pw--centered': isFloatingResting }"
        data-testid="toggle-password-visibility"
        :aria-label="showPassword ? sharedCa.common.hidePassword : sharedCa.common.showPassword"
        @click="showPassword = !showPassword"
      >
        <svg class="c-input__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
          <path :d="showPassword ? pathVisibilityOff : pathVisibility" />
        </svg>
      </button>
    </div>
  </div>
</template>

<style lang="scss" src="./AppInput.scss"></style>
