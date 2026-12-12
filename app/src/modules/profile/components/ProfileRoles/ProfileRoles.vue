<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { iconEdit } from '@shared';
import type { User, UserRole } from '@/modules/auth/types/auth';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  user?: User | null;
  editable?: boolean;
}

const { t } = useI18n();

const props = withDefaults(defineProps<Props>(), {
  user: null,
  editable: false,
});

const emit = defineEmits<{
  'update:role': [role: UserRole];
  edit: [];
}>();

const DEFAULT_ROLE_LABELS: Record<UserRole, string[]> = {
  admin: ['Administració'],
  member: ['Portadors'],
};

const assignedRoles = computed<string[]>(() => {
  const user = props.user;
  if (!user) return [];
  if (Array.isArray(user.roles) && user.roles.length > 0) return user.roles;
  return (user.role && DEFAULT_ROLE_LABELS[user.role]) ?? [];
});
</script>

<template>
  <section class="c-profile-roles" aria-labelledby="roles-heading">
    <div class="c-profile-roles__header">
      <h2 id="roles-heading" class="c-profile-roles__title">{{ t('profile.roles.title') }}</h2>

      <button
        v-if="editable"
        type="button"
        class="c-profile-roles__edit-btn"
        data-testid="edit-roles-btn"
        :aria-label="t('profile.roles.editAriaLabel')"
        @click="emit('edit')"
      >
        <ion-icon class="c-profile-roles__edit-icon" :icon="iconEdit" aria-hidden="true" />
      </button>
    </div>

    <ul v-if="assignedRoles.length > 0" class="c-profile-roles__list">
      <li v-for="role in assignedRoles" :key="role" class="c-profile-roles__item">
        {{ role }}
      </li>
    </ul>
    <p v-else class="c-profile-roles__empty">{{ t('profile.roles.noRoles') }}</p>
  </section>
</template>

<style lang="scss" src="./ProfileRoles.scss"></style>
