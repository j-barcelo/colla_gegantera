<script setup lang="ts">
import AvatarPreviewModal from '@/core/components/AvatarPreviewModal/AvatarPreviewModal.vue';
import EditUserModal from '@/core/components/EditUserModal/EditUserModal.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import UserAvatar from '@/core/components/UserAvatar/UserAvatar.vue';
import { useAvatarUpload } from '@/core/composables/useAvatarUpload';
import { formatUserHandle } from '@/core/utils/user';
import { useAuth } from '@/modules/auth/composables/useAuth';
import type { UpdatePasswordData, UpdateProfileData } from '@/modules/auth/types/auth';
import ChangePasswordModal from '@/modules/profile/components/ChangePasswordModal/ChangePasswordModal.vue';
import ProfileDetails from '@/modules/profile/components/ProfileDetails/ProfileDetails.vue';
import ProfileRoles from '@/modules/profile/components/ProfileRoles/ProfileRoles.vue';
import ProfileSecurity from '@/modules/profile/components/ProfileSecurity/ProfileSecurity.vue';
import { IonContent, IonIcon, IonPage, onIonViewWillEnter } from '@ionic/vue';
import {
  AppButton,
  extractApiError,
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

const activeTab = ref<'details' | 'preferences'>('details');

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

onIonViewWillEnter(async () => {
  if (token.value) await fetchUser();
});

const userHandle = computed(() => formatUserHandle(user.value));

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
    profileError.value = extractApiError(err, t('feedback.profileUpdateFallback'));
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
    passwordError.value = extractApiError(err, t('feedback.passwordUpdateFallback'));
  }
};

const handleLogout = async (): Promise<void> => {
  await logout();
  await router.push('/login');
};
</script>

<template>
  <ion-page class="c-profile-page">
    <SafeAreaStrip position="top" variant="primary" />

    <ion-content class="c-profile-content">
      <main class="c-profile-view">
        <!-- Full-width Blue Hero Header (Details) -->
        <header
          class="c-profile-header"
          :class="{ 'c-profile-header--hidden-desktop': activeTab !== 'details' }"
        >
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

          <div class="c-profile-header__avatar-wrapper">
            <UserAvatar
              ref="avatarComponentRef"
              :src="user?.avatar"
              :alt="t('profile.header.avatarAlt', { name: user?.name || 'usuari' })"
              size="xl"
              editable
              :disabled="isLoading"
              class="c-profile-header__avatar"
              @select-file="handleAvatarSelected"
            />
          </div>
        </header>

        <!-- Full-width Black Hero Header (Security on Desktop Preferences tab) -->
        <header
          class="c-profile-header c-profile-header--dark c-profile-header--desktop-only"
          :class="{ 'c-profile-header--hidden-desktop': activeTab !== 'preferences' }"
        >
          <div class="c-profile-header__top c-profile-header__top--security">
            <h1 class="c-profile-header__title">{{ t('profile.security.title') }}</h1>

            <AppButton
              type="button"
              variant="outline-primary"
              class="c-profile-header__security-btn"
              data-testid="desktop-change-password-btn"
              :disabled="isLoading"
              @click="openPasswordModal"
            >
              {{ t('profile.security.changePasswordButton') }}
            </AppButton>
          </div>
        </header>

        <nav class="c-profile-view__subnav" :aria-label="t('profile.header.title')">
          <button
            type="button"
            class="c-profile-view__subnav-item"
            :class="{ 'c-profile-view__subnav-item--active': activeTab === 'details' }"
            :aria-current="activeTab === 'details' ? 'page' : undefined"
            data-testid="profile-tab-details"
            @click="activeTab = 'details'"
          >
            {{ t('profile.header.title') }}
          </button>

          <button
            type="button"
            class="c-profile-view__subnav-item"
            :class="{ 'c-profile-view__subnav-item--active': activeTab === 'preferences' }"
            :aria-current="activeTab === 'preferences' ? 'page' : undefined"
            data-testid="profile-tab-preferences"
            @click="activeTab = 'preferences'"
          >
            {{ t('profile.preferences.tabTitle') }}
          </button>
        </nav>

        <div class="c-profile-view__main">
          <div
            class="c-profile-view__details-grid"
            :class="{ 'c-profile-view__panel--hidden-desktop': activeTab !== 'details' }"
          >
            <ProfileDetails :user="user" :editable="true" @edit="startEditing" />

            <ProfileRoles
              :user="user"
              :editable="false"
              class="c-profile-view__roles c-profile-roles--responsive-light"
            />
          </div>

          <ProfileSecurity
            class="c-profile-view__security"
            :class="{ 'c-profile-view__panel--hidden-desktop': activeTab !== 'preferences' }"
            :disabled="isLoading"
            :show-language="availableLocales.length > 1"
            :selected-locale="selectedLocaleOption"
            :locale-options="localeOptions"
            :is-loading-locales="isLoadingLocales"
            @change-password="openPasswordModal"
            @change-locale="handleLocaleChange"
          />
        </div>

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
