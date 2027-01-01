<script setup lang="ts">
import type { FormOption } from '../../../core/types/common';

export type RadioOption = FormOption;

interface Props {
  name: string;
  idPrefix?: string;
  options: RadioOption[];
  variant?: 'light' | 'dark';
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  idPrefix: '',
  variant: 'light',
  disabled: false,
});

const model = defineModel<string>({ required: true });

const optionId = (value: string): string => `${props.idPrefix || props.name}-${value}`;
</script>

<template>
  <div class="c-radio-group" :class="`c-radio-group--${variant}`">
    <label v-for="option in options" :key="option.value" class="c-radio-group__option" :for="optionId(option.value)">
      <input
        :id="optionId(option.value)"
        v-model="model"
        type="radio"
        :name="name"
        :value="option.value"
        :disabled="disabled"
        class="c-radio-group__input"
      />
      <span>
        {{ option.label }}
        <span v-if="option.note" class="c-radio-group__note">({{ option.note }})</span>
      </span>
    </label>
  </div>
</template>

<style lang="scss" src="./AppRadioGroup.scss"></style>
