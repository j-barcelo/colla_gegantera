<script setup lang="ts">
import { computed, ref } from 'vue';
import { pathVisibility, pathVisibilityOff } from '../../../core/icons';

interface Props {
  modelValue?: string;
  id: string;
  name?: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url' | 'datetime-local' | 'textarea';
  variant?: 'filled' | 'outline';
  showLabel?: boolean;
  required?: boolean;
  rows?: number;
  placeholder?: string;
  label?: string;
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
  required: false,
  rows: 3,
  placeholder: '',
  label: '',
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
const internalError = ref('');

const isPassword = computed(() => props.type === 'password');
const isTextarea = computed(() => props.type === 'textarea');
const isAutoWidth = computed(() => props.type === 'datetime-local');
const resolvedType = computed(() => (isPassword.value && showPassword.value ? 'text' : props.type));
const displayError = computed(() => props.error || internalError.value);
const resolvedAutocomplete = computed(() => {
  if (props.autocomplete) return props.autocomplete;
  const fieldName = props.name || props.id;
  if (fieldName === 'name') return 'given-name';
  if (fieldName === 'surname') return 'family-name';
  if (fieldName === 'address') return 'street-address';
  if (fieldName === 'code') return 'one-time-code';
  return undefined;
});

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

const onBlur = (): void => {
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
      'c-input--labeled': showLabel && !!label,
      'c-input--multiline': isTextarea,
      'c-input--auto-width': isAutoWidth,
      'c-input--error': !!displayError,
    }"
  >
    <span v-if="displayError" class="c-input__error">{{ displayError }}</span>
    <label :for="id" :class="showLabel && label ? 'c-input__label' : 'u-visually-hidden'">
      {{ label || placeholder
      }}<span v-if="required && showLabel && label" class="c-input__required" aria-hidden="true">*</span>
    </label>
    <div class="c-input__row">
      <slot name="prefix" />
      <textarea
        v-if="isTextarea"
        :id="id"
        :value="modelValue"
        :name="name || id"
        :rows="rows"
        :placeholder="placeholder"
        :aria-required="required || undefined"
        :aria-invalid="!!displayError"
        class="c-input__control c-input__control--textarea"
        :disabled="disabled"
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
        :placeholder="placeholder"
        :aria-required="required || undefined"
        :aria-invalid="!!displayError"
        class="c-input__control"
        :class="{ 'c-input__control--placeholder': isAutoWidth && !modelValue }"
        :disabled="disabled"
        @blur="onBlur"
        @input="onInput"
      />
      <slot name="suffix" />
      <button
        v-if="isPassword"
        type="button"
        class="c-input__toggle-pw"
        data-testid="toggle-password-visibility"
        :aria-label="showPassword ? 'Amaga la contrasenya' : 'Mostra la contrasenya'"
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
