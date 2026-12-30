<script setup lang="ts">
import AvatarPreviewModal from '@/core/components/AvatarPreviewModal/AvatarPreviewModal.vue';
import EditUserModal from '@/core/components/EditUserModal/EditUserModal.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import UserAvatar from '@/core/components/UserAvatar/UserAvatar.vue';
import { useAvatarUpload } from '@/core/composables/useAvatarUpload';
import { useAuth } from '@/modules/auth/composables/useAuth';
import type { UpdatePasswordData, UpdateProfileData } from '@/modules/auth/types/auth';
import ChangePasswordModal from '@/modules/profile/components/ChangePasswordModal/ChangePasswordModal.vue';
import ProfileDetails from '@/modules/profile/components/ProfileDetails/ProfileDetails.vue';
import ProfileRoles from '@/modules/profile/components/ProfileRoles/ProfileRoles.vue';
import ProfileSecurity from '@/modules/profile/components/ProfileSecurity/ProfileSecurity.vue';
import { IonContent, IonIcon, IonPage, onIonViewWillEnter } from '@ionic/vue';
import {
  ApiError,
  iconLogout,
  t,
  useLocales,
  useNotification,
  type SelectOption,
} from '@shared';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

const COLLA_DEFAULT_LOCALE_OPTION = 'default';

const router = useRouter();
const { user, token, isLoading, fetchUser, updateProfile, updatePassword, updateAvatar, logout } = useAuth();
const { availableLocales, defaultLocale, userLocale, isLoading: isLoadingLocales, setLocale } = useLocales();
const { notify } = useNotification();

const defaultLocaleName = computed(
  () => availableLocales.value.find((item) => item.code === defaultLocale.value)?.name ?? defaultLocale.value,
);

const selectedLocaleOption = computed(() => userLocale.value ?? COLLA_DEFAULT_LOCALE_OPTION);

const localeOptions = computed<SelectOption[]>(() => [
  {
    value: COLLA_DEFAULT_LOCALE_OPTION,
    label: t('profile.language.collaDefault'),
    note: defaultLocaleName.value,
  },
  ...availableLocales.value.map((item) => ({
    value: item.code,
    label: item.name,
  })),
]);

const handleLocaleChange = async (nextLocale: string): Promise<void> => {
  if (!nextLocale || nextLocale === selectedLocaleOption.value) return;

  try {
    await setLocale(nextLocale === COLLA_DEFAULT_LOCALE_OPTION ? null : nextLocale);
    notify({
      title: t('profile.language.updatedTitle'),
      message: t('profile.language.updatedMessage'),
      variant: 'primary',
    });
  } catch (err: unknown) {
    notify({
      title: t('profile.language.title'),
      message: err instanceof Error ? err.message : t('feedback.localeFetchError'),
      variant: 'danger',
    });
  }
};

const showEditModal = ref(false);
const showPasswordModal = ref(false);
const avatarComponentRef = ref<InstanceType<typeof UserAvatar> | null>(null);

const profileError = ref('');
const passwordError = ref('');

const { showAvatarModal, avatarPreviewUrl, handleAvatarSelected, cancelAvatarPreview, confirmAvatarUpload } =
  useAvatarUpload(async (file) => {
    await updateAvatar(file);
    notify({
      title: t('profile.notifications.avatarTitle'),
      message: t('feedback.avatarUpdateSuccess'),
      variant: 'primary',
    });
  });

const triggerAvatarSelection = (): void => {
  avatarComponentRef.value?.openFilePicker();
};

const handleProfileServerError = (err: unknown): void => {
  if (err instanceof ApiError && err.errors) {
    const firstMsg = Object.values(err.errors)[0]?.[0];
    profileError.value = firstMsg || t('feedback.profileUpdateFallback');
  } else if (err instanceof Error) {
    profileError.value = err.message;
  } else {
    profileError.value = t('feedback.profileUpdateFallback');
  }
};

const handlePasswordServerError = (err: unknown): void => {
  if (err instanceof ApiError && err.errors) {
    const firstMsg = Object.values(err.errors)[0]?.[0];
    passwordError.value = firstMsg || t('feedback.passwordUpdateFallback');
  } else if (err instanceof Error) {
    passwordError.value = err.message;
  } else {
    passwordError.value = t('feedback.passwordUpdateFallback');
  }
};

onIonViewWillEnter(async () => {
  if (token.value) await fetchUser();
});

const userHandle = computed(() => {
  if (user.value?.username) return `#${user.value.username.replace(/^#/, '')}`;
  if (user.value?.email) return `#${user.value.email.split('@')[0]}`;
  if (user.value?.name) return `#${user.value.name.toLowerCase().replace(/\s+/g, '')}`;
  return '#usuari';
});

const startEditing = (): void => {
  profileError.value = '';
  showEditModal.value = true;
};

const cancelEditing = (): void => {
  profileError.value = '';
  showEditModal.value = false;
};

const saveProfile = async (data: UpdateProfileData): Promise<void> => {
  try {
    await updateProfile(data);
    showEditModal.value = false;
    notify({
      title: t('profile.notifications.detailsTitle'),
      message: t('feedback.profileUpdateSuccess'),
      variant: 'primary',
    });
  } catch (err: unknown) {
    handleProfileServerError(err);
  }
};

const openPasswordModal = (): void => {
  passwordError.value = '';
  showPasswordModal.value = true;
};

const closePasswordModal = (): void => {
  passwordError.value = '';
  showPasswordModal.value = false;
};

const handlePasswordChange = async (data: UpdatePasswordData): Promise<void> => {
  passwordError.value = '';
  try {
    await updatePassword(data);
    showPasswordModal.value = false;
    notify({
      title: t('profile.notifications.passwordTitle'),
      message: t('feedback.passwordUpdateSuccess'),
      variant: 'primary',
    });
  } catch (err: unknown) {
    handlePasswordServerError(err);
  }
};

const handleLogout = async (): Promise<void> => {
  await logout();
  await router.push('/login');
};
</script>

<template>
  <ion-page>
    <SafeAreaStrip position="top" variant="primary" />

    <ion-content class="c-profile-content">
      <main class="c-profile-view">
        <!-- Cyan Hero Header -->
        <header class="c-profile-header">
          <div class="c-profile-header__top">
            <div class="c-profile-header__text">
              <h1 class="c-profile-header__title">{{ t('profile.header.title') }}</h1>
              <p class="c-profile-header__handle">{{ userHandle }}</p>
            </div>

            <button
              type="button"
              class="c-profile-header__logout"
              data-testid="logout-btn"
              :aria-label="t('profile.header.logoutAriaLabel')"
              @click="handleLogout"
            >
              <ion-icon :icon="iconLogout" aria-hidden="true" />
            </button>
          </div>

          <!-- Overlapping Avatar -->
          <div class="c-profile-header__avatar-wrapper">
            <UserAvatar
              ref="avatarComponentRef"
              :src="user?.avatar"
              :alt="t('profile.header.avatarAlt', { name: user?.name || 'usuari' })"
              size="xl"
              editable
              :disabled="isLoading"
              @select-file="handleAvatarSelected"
            />
          </div>
        </header>

        <!-- Personal Details Section (White Background) -->
        <ProfileDetails :user="user" :editable="true" @edit="startEditing" />

        <!-- Roles & Permissions Section (Full Cyan Background) -->
        <ProfileRoles :user="user" :editable="false" />

        <!-- Security & Preferences Section (Black Background) -->
        <ProfileSecurity
          :disabled="isLoading"
          :show-language="availableLocales.length > 1"
          :selected-locale="selectedLocaleOption"
          :locale-options="localeOptions"
          :is-loading-locales="isLoadingLocales"
          @change-password="openPasswordModal"
          @change-locale="handleLocaleChange"
        />

        <!-- Modal d'edició de dades personals -->
        <EditUserModal
          v-model:is-open="showEditModal"
          :user="user"
          :is-saving="isLoading"
          :error-message="profileError"
          @close="cancelEditing"
          @save="saveProfile"
        />

        <!-- Modal de canvi de contrasenya -->
        <ChangePasswordModal
          v-model:is-open="showPasswordModal"
          :is-saving="isLoading"
          :error-message="passwordError"
          @close="closePasswordModal"
          @save="handlePasswordChange"
        />

        <!-- Modal de previsualització d'avatar -->
        <AvatarPreviewModal
          v-model:is-open="showAvatarModal"
          :preview-url="avatarPreviewUrl"
          :alt-text="t('profile.modals.avatarAlt', { name: user?.name || 'usuari' })"
          :is-loading="isLoading"
          @close="cancelAvatarPreview"
          @change-file="triggerAvatarSelection"
          @confirm="confirmAvatarUpload"
        />
      </main>
    </ion-content>
  </ion-page>
</template>

<style lang="scss" src="./ProfilePage.scss"></style>
