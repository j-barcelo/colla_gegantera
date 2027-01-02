<script setup lang="ts">
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import UserAvatar from '@/core/components/UserAvatar/UserAvatar.vue';
import { useDesktopViewport } from '@/core/composables/useDesktopViewport';
import { useInteractiveSwipe, type SwipeDirection } from '@/core/composables/useInteractiveSwipe';
import { instantTransition } from '@/core/utils/pageTransitions';
import { useAuth } from '@/modules/auth/composables/useAuth';
import { IonIcon, IonPage, IonRouterOutlet, IonTabBar, IonTabButton, IonTabs, useIonRouter } from '@ionic/vue';
import { iconHome, iconHomeFilled, iconPhotoLibrary, iconPhotoLibraryFilled, t } from '@shared';
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';

const TAB_ORDER = ['admin', 'home', 'gallery', 'profile'] as const;
type TabId = (typeof TAB_ORDER)[number];

const { user, isAdmin } = useAuth();
const route = useRoute();
const ionRouter = useIonRouter();
const { isDesktop } = useDesktopViewport();
const pageRef = ref<InstanceType<typeof IonPage> | null>(null);

const currentTab = computed<TabId>(() => TAB_ORDER.find((tab) => route.path.startsWith(`/${tab}`)) ?? 'home');

const resolveSwipeTarget = (direction: SwipeDirection): TabId | null => {
  const idx = TAB_ORDER.indexOf(currentTab.value);
  const nextTab = direction === 'left' ? TAB_ORDER[idx + 1] : TAB_ORDER[idx - 1];
  if (!nextTab) return null;
  if (nextTab === 'admin' && !isAdmin?.value) return null;
  return nextTab;
};

useInteractiveSwipe({
  containerRef: pageRef,
  enabled: () => !isDesktop.value,
  resolveTarget: (direction, container) => {
    const target = resolveSwipeTarget(direction);
    if (!target) return null;

    const activeEl = container.querySelector<HTMLElement>(`.c-${currentTab.value}-page`);
    if (!activeEl) return null;

    return {
      activeEl,
      peekEl: container.querySelector<HTMLElement>(`.c-${target}-page`),
      commit: () => ionRouter.navigate(`/${target}`, 'none', 'push', instantTransition),
    };
  },
});
</script>

<template>
  <ion-page ref="pageRef" class="c-tabs-page">
    <ion-tabs>
      <ion-router-outlet :animated="!isDesktop"></ion-router-outlet>

      <ion-tab-bar
        v-show="currentTab !== 'admin'"
        slot="bottom"
        class="c-app-tab-bar"
        :class="{ 'c-app-tab-bar--dark': currentTab === 'gallery' }"
        :aria-label="t('navigation.tabsAriaLabel')"
      >
        <ion-tab-button tab="home" href="/home" class="c-app-tab-bar__item" :aria-label="t('navigation.home')">
          <ion-icon aria-hidden="true" :icon="currentTab === 'home' ? iconHomeFilled : iconHome" />
        </ion-tab-button>

        <ion-tab-button
          tab="gallery"
          href="/gallery"
          class="c-app-tab-bar__item"
          :aria-label="t('navigation.gallery')"
        >
          <ion-icon aria-hidden="true" :icon="currentTab === 'gallery' ? iconPhotoLibraryFilled : iconPhotoLibrary" />
        </ion-tab-button>

        <ion-tab-button
          tab="profile"
          href="/profile"
          class="c-app-tab-bar__item"
          :aria-label="t('navigation.profile')"
        >
          <UserAvatar
            :src="user?.avatar"
            :alt="t('profile.header.defaultAvatarAlt')"
            size="sm"
            aria-hidden="true"
            class="c-app-tab-bar__avatar"
          />
        </ion-tab-button>
      </ion-tab-bar>

      <SafeAreaStrip slot="bottom" position="bottom" :variant="currentTab === 'gallery' ? 'dark' : 'light'" />
    </ion-tabs>
  </ion-page>
</template>

<style lang="scss" src="./TabsPage.scss"></style>
