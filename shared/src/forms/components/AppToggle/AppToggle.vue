<script setup lang="ts">
interface Props {
  id: string;
  label: string;
  disabled?: boolean;
}

withDefaults(defineProps<Props>(), {
  disabled: false,
});

const model = defineModel<boolean>({ required: true });
</script>

<template>
  <label :for="id" class="c-app-toggle" :class="{ 'c-app-toggle--disabled': disabled }">
    <input
      :id="id"
      v-model="model"
      type="checkbox"
      role="switch"
      :aria-checked="model"
      :disabled="disabled"
      class="c-app-toggle__input"
    />
    <span class="c-app-toggle__track" :class="{ 'c-app-toggle__track--checked': model }" aria-hidden="true">
      <span class="c-app-toggle__thumb" :class="{ 'c-app-toggle__thumb--checked': model }" />
    </span>
    <span class="c-app-toggle__label">{{ label }}</span>
  </label>
</template>

<style lang="scss" src="./AppToggle.scss"></style>
