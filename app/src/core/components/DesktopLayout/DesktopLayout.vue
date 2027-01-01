<script setup lang="ts">
import UserAvatar from '@/core/components/UserAvatar/UserAvatar.vue';
import { useAuth } from '@/modules/auth/composables/useAuth';
import { IonIcon } from '@ionic/vue';
import {
  iconAdminPanelSettings,
  iconAdminPanelSettingsFilled,
  iconChevronLeft,
  iconChevronRight,
  iconHome,
  iconHomeFilled,
  iconLogout,
  iconNotifications,
  iconPhotoLibrary,
  iconPhotoLibraryFilled,
  resolveStorageUrl,
  t,
  useBranding,
  useOverlayClose,
} from '@shared';
import defaultLogoUrl from '@shared/assets/images/logo-colla.svg';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'app_sidebar_collapsed';

function readInitialCollapsedState(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

const route = useRoute();
const router = useRouter();
const { user, token, isAdmin, logout } = useAuth();
const { branding } = useBranding();

const logoSrc = computed(() => resolveStorageUrl(branding.value.logo_url) || defaultLogoUrl);
const brandLabel = computed(() => branding.value.colla_name || t('auth.login.logoAlt'));

const userMenuRef = ref<HTMLElement | null>(null);
const isUserMenuOpen = ref(false);
const isSidebarCollapsed = ref(readInitialCollapsedState());
const showDesktopChrome = computed(() => Boolean(token.value) && !route.meta?.guestOnly);
const isDarkSurface = computed(() => route.path.includes('/tabs/gallery'));

const activeSection = computed<'home' | 'gallery' | 'profile' | 'admin'>(() => {
  if (route.path.startsWith('/admin')) return 'admin';
  if (route.path.includes('/tabs/gallery')) return 'gallery';
  if (route.path.includes('/tabs/profile')) return 'profile';
  return 'home';
});

const navItems = computed(() => [
  {
    id: 'home' as const,
    path: '/tabs/home',
    label: t('navigation.home'),
    icon: iconHome,
    activeIcon: iconHomeFilled,
    testId: 'desktop-nav-home',
  },
  {
    id: 'gallery' as const,
    path: '/tabs/gallery',
    label: t('navigation.gallery'),
    icon: iconPhotoLibrary,
    activeIcon: iconPhotoLibraryFilled,
    testId: 'desktop-nav-gallery',
  },
  ...(isAdmin.value
    ? [
        {
          id: 'admin' as const,
          path: '/admin',
          label: t('navigation.admin'),
          icon: iconAdminPanelSettings,
          activeIcon: iconAdminPanelSettingsFilled,
          testId: 'desktop-nav-admin',
        },
      ]
    : []),
]);

const userDisplayName = computed(() => {
  if (!user.value) return '';
  return [user.value.name, user.value.surname].filter(Boolean).join(' ') || user.value.email;
});

const userSecondaryText = computed(() => {
  if (user.value?.email) return user.value.email;
  if (user.value?.username) return `#${user.value.username.replace(/^#/, '')}`;
  return '';
});

const closeUserMenu = (): void => {
  isUserMenuOpen.value = false;
};

const toggleUserMenu = (): void => {
  isUserMenuOpen.value = !isUserMenuOpen.value;
};

useOverlayClose(userMenuRef, isUserMenuOpen, closeUserMenu);

const toggleSidebar = (): void => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value;
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(isSidebarCollapsed.value));
  } catch {
    // Ignore storage quota/availability errors
  }
};

const navigateTo = async (path: string): Promise<void> => {
  closeUserMenu();
  if (route.path === path) return;
  await router.push(path);
};

const handleLogout = async (): Promise<void> => {
  closeUserMenu();
  await logout();
  await router.replace('/login');
};
</script>

<template>
  <div class="c-desktop-layout">
    <header v-if="showDesktopChrome" class="c-desktop-layout__topbar">
      <button
        type="button"
        class="c-desktop-layout__brand-btn"
        data-testid="desktop-topbar-brand"
        @click="navigateTo('/tabs/home')"
      >
        <img :src="logoSrc" :alt="brandLabel" class="c-desktop-layout__logo" width="140" height="38" />
      </button>

      <div class="c-desktop-layout__topbar-end">
        <button
          type="button"
          class="c-desktop-layout__icon-btn"
          :aria-label="t('home.notificationsAriaLabel', { count: 1 })"
        >
          <ion-icon :icon="iconNotifications" aria-hidden="true" />
          <span class="c-desktop-layout__bell-badge" aria-hidden="true">1</span>
        </button>

        <div ref="userMenuRef" class="c-desktop-layout__user-menu-wrap">
          <button
            type="button"
            class="c-desktop-layout__user-trigger"
            :class="{
              'c-desktop-layout__user-trigger--active': activeSection === 'profile' || isUserMenuOpen,
            }"
            :aria-expanded="isUserMenuOpen"
            aria-controls="desktop-user-dropdown"
            :aria-label="t('navigation.userProfileAriaLabel')"
            data-testid="desktop-topbar-user-trigger"
            @click="toggleUserMenu"
          >
            <UserAvatar
              :src="user?.avatar"
              :alt="t('profile.header.defaultAvatarAlt')"
              size="sm"
              aria-hidden="true"
              class="c-desktop-layout__user-avatar"
            />
          </button>

          <div
            v-if="isUserMenuOpen"
            id="desktop-user-dropdown"
            class="c-desktop-layout__user-dropdown"
            data-testid="desktop-topbar-user-menu"
          >
            <div class="c-desktop-layout__user-dropdown-header">
              <UserAvatar
                :src="user?.avatar"
                :alt="t('profile.header.defaultAvatarAlt')"
                size="md"
                class="c-desktop-layout__user-dropdown-avatar"
              />
              <div class="c-desktop-layout__user-dropdown-info">
                <div class="c-desktop-layout__user-dropdown-name-row">
                  <span class="c-desktop-layout__user-dropdown-name">{{ userDisplayName }}</span>
                  <span v-if="isAdmin" class="c-desktop-layout__user-dropdown-role">
                    {{ t('domain.roles.adminBadge') }}
                  </span>
                </div>
                <span v-if="userSecondaryText" class="c-desktop-layout__user-dropdown-email">{{ userSecondaryText }}</span>
              </div>
            </div>

            <div class="c-desktop-layout__user-dropdown-actions">
              <button
                type="button"
                class="c-desktop-layout__user-dropdown-item"
                data-testid="desktop-topbar-profile"
                @click="navigateTo('/tabs/profile')"
              >
                <span>{{ t('profile.header.title') }}</span>
              </button>

              <button
                type="button"
                class="c-desktop-layout__user-dropdown-item c-desktop-layout__user-dropdown-item--danger"
                data-testid="desktop-topbar-logout"
                @click="handleLogout"
              >
                <ion-icon class="c-desktop-layout__user-dropdown-icon" :icon="iconLogout" aria-hidden="true" />
                <span>{{ t('profile.header.logoutAriaLabel') }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <div class="c-desktop-layout__workspace">
      <aside
        v-if="showDesktopChrome"
        class="c-desktop-layout__sidebar"
        :class="{
          'c-desktop-layout__sidebar--dark': isDarkSurface,
          'c-desktop-layout__sidebar--collapsed': isSidebarCollapsed,
        }"
        :aria-label="t('navigation.sidebarAriaLabel')"
      >
        <nav id="desktop-sidebar-nav" class="c-desktop-layout__nav" :aria-label="t('navigation.sidebarAriaLabel')">
          <button
            v-for="item in navItems"
            :key="item.id"
            type="button"
            class="c-desktop-layout__nav-item"
            :class="{ 'c-desktop-layout__nav-item--active': activeSection === item.id }"
            :aria-current="activeSection === item.id ? 'page' : undefined"
            :aria-label="isSidebarCollapsed ? item.label : undefined"
            :title="isSidebarCollapsed ? item.label : undefined"
            :data-testid="item.testId"
            @click="navigateTo(item.path)"
          >
            <ion-icon
              class="c-desktop-layout__nav-icon"
              :icon="activeSection === item.id ? item.activeIcon : item.icon"
              aria-hidden="true"
            />
            <span v-if="!isSidebarCollapsed" class="c-desktop-layout__nav-label">{{ item.label }}</span>
          </button>
        </nav>

        <button
          type="button"
          class="c-desktop-layout__collapse-btn"
          aria-controls="desktop-sidebar-nav"
          :aria-expanded="!isSidebarCollapsed"
          :aria-label="isSidebarCollapsed ? t('navigation.expandSidebar') : t('navigation.collapseSidebar')"
          :title="isSidebarCollapsed ? t('navigation.expandSidebar') : t('navigation.collapseSidebar')"
          data-testid="desktop-sidebar-toggle"
          @click="toggleSidebar"
        >
          <ion-icon
            class="c-desktop-layout__nav-icon"
            :icon="isSidebarCollapsed ? iconChevronRight : iconChevronLeft"
            aria-hidden="true"
          />
        </button>
      </aside>

      <div class="c-desktop-layout__viewport">
        <slot />
      </div>
    </div>
  </div>
</template>

<style lang="scss" src="./DesktopLayout.scss"></style>
