<script setup lang="ts">
import AvatarPreviewModal from '@/core/components/AvatarPreviewModal/AvatarPreviewModal.vue';
import EditUserModal from '@/core/components/EditUserModal/EditUserModal.vue';
import UserAvatar from '@/core/components/UserAvatar/UserAvatar.vue';
import UserDetailModal from '@/modules/admin/components/UserDetailModal/UserDetailModal.vue';
import { useAvatarUpload } from '@/core/composables/useAvatarUpload';
import { useAdminUsers } from '@/modules/admin/composables/useAdminUsers';
import { useAuth } from '@/modules/auth/composables/useAuth';
import type { UpdateProfileData, User } from '@/modules/auth/types/auth';
import { alertController, IonButton, IonIcon, IonSpinner } from '@ionic/vue';
import type { FilterDropdownOption } from '@shared';
import { AppFilterDropdown, FORM_MESSAGES, iconArrowBack, iconPersonAdd, useNotification } from '@shared';
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const ALL_FILTER_ID = 'all';
const PENDING_FILTER_ID = 'pending';

interface Props {
  initialUsersLimit?: number;
}

const props = withDefaults(defineProps<Props>(), {
  initialUsersLimit: 6,
});

const { t } = useI18n();

const emit = defineEmits<{
  'modal-open': [isOpen: boolean];
  back: [];
}>();

const {
  users,
  roles: availableRoles,
  isLoading,
  error,
  fetchUsers,
  fetchRoles,
  addAllowedEmail,
  updateUser,
  updateUserAvatar,
  removeUserOrInvitation,
} = useAdminUsers();
const { user: authUser, syncCurrentUser, fetchUser: refreshAuthUser } = useAuth();
const { notify } = useNotification();

const activeRoleFilter = ref<string>(ALL_FILTER_ID);

const isPendingUser = (user: User): boolean => Boolean(user.is_pending) || user.status === 'pending';

const resolveUserRoles = (user: User): string[] => {
  if (Array.isArray(user.roles) && user.roles.length > 0) {
    return user.roles;
  }

  const adminRole = availableRoles.value.find((role) => role.is_admin)?.name;
  if (user.role === 'admin' && adminRole) {
    return [adminRole];
  }

  return [];
};

const filterOptions = computed<FilterDropdownOption[]>(() => [
  ...availableRoles.value.map((role) => ({ id: role.name, label: role.name })),
  { id: PENDING_FILTER_ID, label: t('domain.attendance.tentative') },
  { id: ALL_FILTER_ID, label: t('adminUsers.filterAll') },
]);

const filteredUsers = computed<User[]>(() => {
  if (activeRoleFilter.value === ALL_FILTER_ID) {
    return users.value;
  }

  if (activeRoleFilter.value === PENDING_FILTER_ID) {
    return users.value.filter(isPendingUser);
  }

  return users.value.filter((user) => !isPendingUser(user) && resolveUserRoles(user).includes(activeRoleFilter.value));
});

const showAllUsers = ref<boolean>(false);

watch(activeRoleFilter, () => {
  showAllUsers.value = false;
});

const hasMoreUsers = computed<boolean>(() => filteredUsers.value.length > props.initialUsersLimit);

const isUsersListExpanded = computed<boolean>(() => showAllUsers.value && hasMoreUsers.value);

const visibleUsers = computed<User[]>(() =>
  isUsersListExpanded.value ? filteredUsers.value : filteredUsers.value.slice(0, props.initialUsersLimit),
);

// Modal state
const showUserModal = ref<boolean>(false);
const showEditModal = ref<boolean>(false);
const selectedUser = ref<User | null>(null);
const isSaving = ref<boolean>(false);
const isSavingAvatar = ref<boolean>(false);
const modalError = ref<string>('');
const userDetailModalRef = ref<InstanceType<typeof UserDetailModal> | null>(null);

const { showAvatarModal, avatarPreviewUrl, handleAvatarSelected, cancelAvatarPreview, confirmAvatarUpload } =
  useAvatarUpload(async (file) => {
    if (!selectedUser.value) return;

    isSavingAvatar.value = true;
    try {
      const updated = await updateUserAvatar(selectedUser.value.id, file);
      selectedUser.value = { ...selectedUser.value, ...updated };

      if (String(selectedUser.value.id) === String(authUser.value?.id)) {
        syncCurrentUser({ avatar: updated.avatar });
        await refreshAuthUser().catch(() => {});
      }

      notify({
        title: t('profile.notifications.avatarTitle'),
        message: FORM_MESSAGES.avatarUpdateSuccess,
        variant: 'primary',
      });
    } finally {
      isSavingAvatar.value = false;
    }
  });

const triggerAvatarSelection = (): void => {
  userDetailModalRef.value?.openAvatarPicker();
};

watch([showUserModal, showEditModal, showAvatarModal], () => {
  emit('modal-open', showUserModal.value || showEditModal.value || showAvatarModal.value);
});

const openUserModal = (user: User): void => {
  selectedUser.value = user;
  modalError.value = '';
  showEditModal.value = false;
  cancelAvatarPreview();
  showUserModal.value = true;
};

const closeModal = (): void => {
  showUserModal.value = false;
  showEditModal.value = false;
  cancelAvatarPreview();
  selectedUser.value = null;
  modalError.value = '';
};

const startEditing = (): void => {
  if (!selectedUser.value) return;
  modalError.value = '';
  showEditModal.value = true;
};

const cancelEditing = (): void => {
  showEditModal.value = false;
  modalError.value = '';
};

const isSelfUser = (userId: User['id']): boolean => {
  return String(userId) === String(authUser.value?.id);
};

const notifyRolesError = (err: unknown): void => {
  const msg = err instanceof Error ? err.message : t('adminUsers.rolesErrorMessage');
  notify({ title: t('adminUsers.rolesErrorTitle'), message: msg, variant: 'danger' });
};

const applyUpdatedUserRoles = async (updated: Partial<User>, newRoles: string[], isSelf: boolean): Promise<void> => {
  if (!selectedUser.value) return;

  const resolvedRoles = updated.roles ?? newRoles;
  selectedUser.value = {
    ...selectedUser.value,
    ...updated,
    roles: resolvedRoles,
  };

  if (isSelf) {
    syncCurrentUser({ roles: resolvedRoles, role: updated.role });
    await refreshAuthUser().catch(() => {});
  }
};

const isAdminRoleName = (roleName: string): boolean => {
  return availableRoles.value.some((role) => role.name === roleName && role.is_admin) || roleName === 'admin';
};

const handleRolesChange = async (newRoles: string[]): Promise<void> => {
  if (!selectedUser.value) return;

  const isSelf = isSelfUser(selectedUser.value.id);
  const hasAdmin = newRoles.some(isAdminRoleName);

  if (isSelf && !hasAdmin) {
    notify({
      title: t('adminUsers.notAllowedTitle'),
      message: t('adminUsers.cannotRemoveOwnAdmin'),
      variant: 'danger',
    });
    return;
  }

  try {
    const updated = await updateUser(selectedUser.value.id, {
      roles: newRoles,
    });
    await applyUpdatedUserRoles(updated, newRoles, isSelf);

    notify({
      title: t('adminUsers.rolesUpdatedTitle'),
      message: t('adminUsers.rolesUpdatedMessage'),
      variant: 'primary',
    });
  } catch (err: unknown) {
    notifyRolesError(err);
  }
};

const handleEditRole = async (): Promise<void> => {
  if (!selectedUser.value) return;

  if (availableRoles.value.length === 0) {
    await fetchRoles().catch(() => {});
  }

  const currentRoles = resolveUserRoles(selectedUser.value);

  const isSelf = isSelfUser(selectedUser.value.id);

  const alert = await alertController.create({
    header: t('adminUsers.editRolesHeader'),
    subHeader: t('adminUsers.editRolesSubHeader', { name: selectedUser.value.name }),
    inputs: availableRoles.value.map((role) => ({
      type: 'checkbox',
      label: role.name,
      value: role.name,
      checked: currentRoles.includes(role.name),
      disabled: isSelf && role.is_admin,
    })),
    buttons: [
      {
        text: t('common.cancel'),
        role: 'cancel',
      },
      {
        text: t('common.save'),
        handler: async (selectedRoles: string[]) => {
          if (Array.isArray(selectedRoles)) {
            await handleRolesChange(selectedRoles);
          }
        },
      },
    ],
  });

  await alert.present();
};

const handleAddNewUser = async (): Promise<void> => {
  const alert = await alertController.create({
    header: t('adminUsers.enableUserHeader'),
    subHeader: t('adminUsers.enableUserSubHeader'),
    inputs: [
      {
        name: 'email',
        type: 'email',
        placeholder: t('adminUsers.enableUserPlaceholder'),
      },
    ],
    buttons: [
      {
        text: t('common.cancel'),
        role: 'cancel',
      },
      {
        text: t('adminUsers.enableUserAction'),
        handler: async (data: { email?: string }) => {
          const email = data.email?.trim();
          if (!email) return false;

          try {
            await addAllowedEmail(email);

            notify({
              title: t('adminUsers.authorizedSuccessTitle'),
              message: t('adminUsers.authorizedSuccessMessage'),
              variant: 'primary',
            });
            return true;
          } catch (err: unknown) {
            const message = err instanceof Error ? err.message : t('adminUsers.authorizedErrorTitle');
            notify({ title: t('adminUsers.authorizedErrorTitle'), message, variant: 'danger' });
            return false;
          }
        },
      },
    ],
  });

  await alert.present();
};

const handleSaveUser = async (data: UpdateProfileData): Promise<void> => {
  if (!selectedUser.value) return;

  isSaving.value = true;
  modalError.value = '';

  try {
    const updated = await updateUser(selectedUser.value.id, { ...data, role: selectedUser.value.role });
    selectedUser.value = { ...selectedUser.value, ...updated };

    if (String(selectedUser.value.id) === String(authUser.value?.id)) {
      syncCurrentUser(updated);
      await refreshAuthUser().catch(() => {});
    }

    showEditModal.value = false;
    notify({
      title: t('adminUsers.userUpdatedTitle'),
      message: t('adminUsers.userUpdatedMessage'),
      variant: 'primary',
    });
  } catch (err: unknown) {
    modalError.value = err instanceof Error ? err.message : t('adminUsers.userUpdatedMessage');
  } finally {
    isSaving.value = false;
  }
};

const executeRemoveUser = async (user: User, isPending: boolean): Promise<void> => {
  try {
    await removeUserOrInvitation(user.id);
    closeModal();
    notify({
      title: isPending ? t('adminUsers.cancelAuthSuccessTitle') : t('adminUsers.deleteSuccessTitle'),
      message: isPending ? t('adminUsers.cancelAuthSuccessMessage') : t('adminUsers.deleteSuccessMessage'),
      variant: 'primary',
    });
  } catch (err: unknown) {
    notifyRolesError(err);
  }
};

const handleRemoveUser = async (user: User): Promise<void> => {
  const isPending = Boolean(user.is_pending);

  if (!isPending && isSelfUser(user.id)) {
    notify({
      title: t('adminUsers.notAllowedTitle'),
      message: t('adminUsers.cannotDeleteSelf'),
      variant: 'danger',
    });
    return;
  }

  const alert = await alertController.create({
    header: isPending ? t('adminUsers.cancelAuthHeader') : t('adminUsers.deleteUserHeader'),
    message: isPending
      ? t('adminUsers.cancelAuthMessage', { email: user.email })
      : t('adminUsers.deleteUserMessage', { name: user.name }),
    buttons: [
      { text: t('common.cancel'), role: 'cancel' },
      {
        text: t('common.delete'),
        role: 'destructive',
        handler: async () => executeRemoveUser(user, isPending),
      },
    ],
  });

  await alert.present();
};

onMounted(async () => {
  await Promise.all([fetchUsers().catch(() => {}), fetchRoles().catch(() => {})]);
});
</script>

<template>
  <div class="c-admin-users-section">
    <!-- Header de la secció -->
    <header class="c-admin-users-section__page-header">
      <div class="c-admin-users-section__actions">
        <button
          type="button"
          class="c-admin-users-section__back-btn"
          data-testid="back-btn"
          :aria-label="t('adminUsers.backAriaLabel')"
          @click="emit('back')"
        >
          <ion-icon :icon="iconArrowBack" aria-hidden="true" />
        </button>
      </div>

      <h2 class="c-admin-users-section__main-title">{{ t('adminUsers.title') }}</h2>

      <div class="c-admin-users-section__subbar">
        <AppFilterDropdown
          v-model="activeRoleFilter"
          :options="filterOptions"
          :fallback-label="t('adminUsers.filterAll')"
        />
        <div class="c-admin-users-section__counter">
          <span class="c-admin-users-section__count-value">{{ filteredUsers.length }}</span>
          {{ t('adminUsers.counterSuffix') }}
        </div>
      </div>
    </header>

    <!-- Botó per afegir nou usuari -->
    <div class="c-admin-users-section__action-bar">
      <button type="button" class="c-admin-users-section__add-btn" data-testid="add-user-btn" @click="handleAddNewUser">
        <ion-icon :icon="iconPersonAdd" class="c-admin-users-section__add-icon" />
        <span>{{ t('adminUsers.addUser') }}</span>
      </button>
    </div>

    <!-- Llistat d'usuaris -->
    <section class="c-admin-users-section__list-section">
      <div v-if="isLoading" class="c-admin-users-section__loading">
        <ion-spinner name="crescent" />
      </div>

      <div v-else-if="error" class="c-admin-users-section__error">
        <p>{{ error }}</p>
        <ion-button fill="outline" size="small" @click="fetchUsers">{{ t('common.retry') }}</ion-button>
      </div>

      <div v-else-if="filteredUsers.length === 0" class="c-admin-users-section__empty">
        <p>{{ t('adminUsers.empty') }}</p>
      </div>

      <ul
        v-else
        class="c-admin-users-section__list"
        :class="{ 'c-admin-users-section__list--expanded': isUsersListExpanded }"
      >
        <li v-for="user in visibleUsers" :key="user.id" class="c-admin-users-section__item">
          <button
            type="button"
            class="c-admin-users-section__item-btn"
            data-testid="user-item-btn"
            :aria-label="t('adminUsers.consultUserAria', { name: user.name })"
            @click="openUserModal(user)"
          >
            <UserAvatar :src="user.avatar" :alt="user.name" size="md" class="c-admin-users-section__avatar" />
            <div class="c-admin-users-section__info">
              <span class="c-admin-users-section__name">
                <strong class="c-admin-users-section__first-name">{{ user.name }}</strong>
                <span v-if="user.surname" class="c-admin-users-section__surname">{{ user.surname }}</span>
              </span>
              <span class="c-admin-users-section__email">{{ user.email }}</span>
            </div>
            <span v-if="user.is_pending" class="c-admin-users-section__badge c-admin-users-section__badge--pending">{{
              t('domain.attendance.tentative')
            }}</span>
            <span v-else-if="user.role === 'admin'" class="c-admin-users-section__badge">{{
              t('domain.roles.adminBadge')
            }}</span>
          </button>
        </li>
      </ul>

      <div v-if="!isLoading && !error && hasMoreUsers" class="c-admin-users-section__footer">
        <button
          type="button"
          class="c-admin-users-section__footer-btn"
          data-testid="toggle-full-users-btn"
          @click="showAllUsers = !showAllUsers"
        >
          <span class="c-admin-users-section__footer-text">{{
            isUsersListExpanded ? t('adminUsers.showLessList') : t('adminUsers.fullList')
          }}</span>
        </button>
      </div>
    </section>

    <!-- Modal de detall d'usuari -->
    <UserDetailModal
      ref="userDetailModalRef"
      :is-open="showUserModal"
      :user="selectedUser"
      :is-saving-avatar="isSavingAvatar"
      @close="closeModal"
      @edit-details="startEditing"
      @edit-roles="handleEditRole"
      @select-avatar="handleAvatarSelected"
      @remove="handleRemoveUser"
    />

    <!-- Modal d'edició de dades personals -->
    <EditUserModal
      v-model:is-open="showEditModal"
      :user="selectedUser"
      :is-saving="isSaving"
      :error-message="modalError"
      @close="cancelEditing"
      @save="handleSaveUser"
    />

    <!-- Modal de previsualització d'avatar -->
    <AvatarPreviewModal
      v-model:is-open="showAvatarModal"
      :preview-url="avatarPreviewUrl"
      :alt-text="
        selectedUser?.name
          ? t('profile.modals.avatarAlt', { name: selectedUser.name })
          : t('profile.modals.defaultAvatarPreviewAlt')
      "
      :is-loading="isSavingAvatar"
      @close="cancelAvatarPreview"
      @change-file="triggerAvatarSelection"
      @confirm="confirmAvatarUpload"
    />
  </div>
</template>

<style lang="scss" src="./AdminUsersSection.scss"></style>
