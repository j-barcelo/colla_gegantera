<script setup lang="ts">
import SettingsSelectRow from '@/core/components/SettingsSelectRow/SettingsSelectRow.vue';
import { AppButton, t, type SelectOption } from '@shared';

interface Props {
  disabled?: boolean;
  showLanguage?: boolean;
  selectedLocale?: string;
  localeOptions?: SelectOption[];
  isLoadingLocales?: boolean;
}

withDefaults(defineProps<Props>(), {
  disabled: false,
  showLanguage: false,
  selectedLocale: '',
  localeOptions: () => [],
  isLoadingLocales: false,
});

const emit = defineEmits<{
  changePassword: [];
  changeLocale: [locale: string];
}>();
</script>

<template>
  <section class="c-profile-security" :aria-label="t('profile.security.title')">
    <div class="c-profile-security__actions">
      <AppButton
        type="button"
        variant="outline-primary"
        class="c-profile-security__btn"
        data-testid="change-password-btn"
        :disabled="disabled"
        @click="emit('changePassword')"
      >
        {{ t('profile.security.changePasswordButton') }}
      </AppButton>
    </div>

    <div v-if="showLanguage" class="c-profile-security__preferences">
      <h2 id="profile-preferences-heading" class="c-profile-security__title">
        {{ t('profile.preferences.title') }}
      </h2>

      <div class="c-profile-security__row">
        <SettingsSelectRow
          id="profile-locale-select"
          :model-value="selectedLocale"
          :options="localeOptions"
          :label="t('profile.language.title')"
          variant="dark"
          :disabled="isLoadingLocales"
          data-testid="profile-locale-select"
          @update:model-value="emit('changeLocale', $event)"
        />
      </div>
    </div>
  </section>
</template>

<style lang="scss" src="./ProfileSecurity.scss"></style>
