<script setup lang="ts">
import type { TrustedColla } from '@shared';
import defaultLogoUrl from '@shared/assets/images/logo-colla.svg';
import { computed, ref, watch } from 'vue';

interface Props {
  colla: Pick<TrustedColla, 'name' | 'api_url' | 'logo_url' | 'primary_color'>;
  forId?: string;
}

const props = defineProps<Props>();

const logoFailed = ref(false);

watch(
  () => props.colla.logo_url,
  () => {
    logoFailed.value = false;
  },
);

const resolvedLogo = computed(() =>
  !props.colla.logo_url || logoFailed.value ? defaultLogoUrl : props.colla.logo_url,
);

const handleLogoError = (): void => {
  logoFailed.value = true;
};
</script>

<template>
  <div class="c-colla-list-item" :class="{ 'c-colla-list-item--interactive': Boolean(forId) }">
    <slot name="leading" />

    <component :is="forId ? 'label' : 'div'" :for="forId" class="c-colla-list-item__body">
      <div
        class="c-colla-list-item__avatar"
        :style="colla.primary_color ? { backgroundColor: colla.primary_color } : undefined"
        aria-hidden="true"
      >
        <img
          :src="resolvedLogo"
          :alt="colla.name"
          loading="lazy"
          class="c-colla-list-item__logo"
          @error="handleLogoError"
        />
      </div>

      <div class="c-colla-list-item__info">
        <strong class="c-colla-list-item__name">{{ colla.name }}</strong>
        <span class="c-colla-list-item__url">{{ colla.api_url }}</span>
      </div>
    </component>

    <slot name="trailing" />
  </div>
</template>

<style lang="scss" src="./CollaListItem.scss"></style>
