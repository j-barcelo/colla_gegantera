<script setup lang="ts">
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import UserAvatar from '@/core/components/UserAvatar/UserAvatar.vue';
import { IonIcon, IonPage, IonRouterOutlet, IonTabBar, IonTabButton, IonTabs } from '@ionic/vue';
import { iconHome, iconHomeFilled, iconPhotoLibrary, iconPhotoLibraryFilled } from '@shared';
import { useAuth } from '@/modules/auth/composables/useAuth';
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';

const { t } = useI18n();
const { user } = useAuth();
const route = useRoute();
const currentTab = ref('home');

watch(
  () => route.path,
  (path) => {
    if (path.includes('/tabs/profile')) {
      currentTab.value = 'profile';
    } else if (path.includes('/tabs/gallery')) {
      currentTab.value = 'gallery';
    } else {
      currentTab.value = 'home';
    }
  },
  { immediate: true },
);

const onTabChange = (event: { tab: string }) => {
  currentTab.value = event.tab;
};
</script>

<template>
  <ion-page>
    <ion-tabs @ion-tabs-did-change="onTabChange">
      <ion-router-outlet></ion-router-outlet>

      <ion-tab-bar
        slot="bottom"
        class="c-app-tab-bar"
        :class="{ 'c-app-tab-bar--dark': currentTab === 'gallery' }"
        :aria-label="t('navigation.tabsAriaLabel')"
      >
        <ion-tab-button tab="home" href="/tabs/home" class="c-app-tab-bar__item" :aria-label="t('navigation.home')">
          <ion-icon aria-hidden="true" :icon="currentTab === 'home' ? iconHomeFilled : iconHome" />
          <span class="c-app-tab-bar__indicator" aria-hidden="true"></span>
        </ion-tab-button>

        <ion-tab-button
          tab="gallery"
          href="/tabs/gallery"
          class="c-app-tab-bar__item"
          :aria-label="t('navigation.gallery')"
        >
          <ion-icon aria-hidden="true" :icon="currentTab === 'gallery' ? iconPhotoLibraryFilled : iconPhotoLibrary" />
          <span class="c-app-tab-bar__indicator" aria-hidden="true"></span>
        </ion-tab-button>

        <ion-tab-button
          tab="profile"
          href="/tabs/profile"
          class="c-app-tab-bar__item"
          :aria-label="t('navigation.profile')"
        >
          <UserAvatar
            :src="user?.avatar"
            :alt="t('profile.header.defaultAvatarAlt')"
            size="sm"
            class="c-app-tab-bar__avatar"
          />
          <span class="c-app-tab-bar__indicator" aria-hidden="true"></span>
        </ion-tab-button>
      </ion-tab-bar>

      <SafeAreaStrip slot="bottom" position="bottom" :variant="currentTab === 'gallery' ? 'dark' : 'light'" />
    </ion-tabs>
  </ion-page>
</template>

<style lang="scss" src="./TabsPage.scss"></style>
