<script setup lang="ts">
import { computed } from 'vue';

export type ButtonVariant = 'outline-light' | 'outline-primary' | 'outline-dark';

interface Props {
  variant?: ButtonVariant;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  uppercase?: boolean;
  href?: string;
  target?: string;
  rel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'outline-light',
  type: 'button',
  disabled: false,
  uppercase: true,
  href: undefined,
  target: undefined,
  rel: undefined,
});

const emit = defineEmits<{
  (e: 'click', event: MouseEvent): void;
}>();

const buttonClasses = computed(() => ['c-btn', `c-btn--${props.variant}`, { 'c-btn--uppercase': props.uppercase }]);
</script>

<template>
  <a v-if="href" :href="href" :target="target" :rel="rel" :class="buttonClasses" @click="emit('click', $event)">
    <slot />
  </a>
  <button v-else :type="type" :class="buttonClasses" :disabled="disabled" @click="emit('click', $event)">
    <slot />
  </button>
</template>

<style lang="scss" src="./AppButton.scss"></style>
