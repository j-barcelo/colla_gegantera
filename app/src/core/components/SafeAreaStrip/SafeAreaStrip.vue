<script setup lang="ts">
import { IonFooter } from '@ionic/vue';

interface Props {
  position: 'top' | 'bottom';
  variant?: 'primary' | 'light' | 'dark';
}

withDefaults(defineProps<Props>(), {
  variant: 'light',
});
</script>

<template>
  <ion-footer
    v-if="position === 'bottom'"
    aria-hidden="true"
    class="c-safe-area-strip c-safe-area-strip--bottom ion-no-border"
    :class="`c-safe-area-strip--${variant}`"
  />
  <div
    v-else
    aria-hidden="true"
    class="c-safe-area-strip c-safe-area-strip--top"
    :class="`c-safe-area-strip--${variant}`"
  />
</template>

<style lang="scss" src="./SafeAreaStrip.scss"></style>
