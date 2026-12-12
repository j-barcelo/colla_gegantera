<script setup lang="ts">
import { AppButton } from '@shared';
import { useI18n } from 'vue-i18n';

interface Props {
  disabled?: boolean;
}

const { t } = useI18n();

withDefaults(defineProps<Props>(), {
  disabled: false,
});

const emit = defineEmits<{
  changePassword: [];
}>();
</script>

<template>
  <section class="c-profile-security" :aria-label="t('profile.security.title')">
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
  </section>
</template>

<style lang="scss" src="./ProfileSecurity.scss"></style>
