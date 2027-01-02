<script setup lang="ts">
import DesktopLayout from '@/core/components/DesktopLayout/DesktopLayout.vue';
import { useDesktopViewport } from '@/core/composables/useDesktopViewport';
import { slideFromRightTransition } from '@/core/utils/pageTransitions';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { IonApp, IonRouterOutlet, useBackButton, useIonRouter } from '@ionic/vue';
import { AppNotificationHost } from '@shared';
import { useRoute } from 'vue-router';

const { isDesktop } = useDesktopViewport();
const route = useRoute();
const ionRouter = useIonRouter();

useBackButton(10, (processNextHandler) => {
  const { path } = route;

  if (path.startsWith('/admin')) {
    ionRouter.navigate('/home', 'none', 'push', slideFromRightTransition);
    return;
  }

  if (path.startsWith('/gallery') || path.startsWith('/profile')) {
    ionRouter.navigate('/home', 'none', 'push');
    return;
  }

  if (path.startsWith('/home')) {
    if (Capacitor.isNativePlatform()) void CapacitorApp.exitApp();
    return;
  }

  processNextHandler();
});
</script>

<template>
  <ion-app>
    <DesktopLayout>
      <ion-router-outlet :animated="!isDesktop" />
    </DesktopLayout>
    <AppNotificationHost />
  </ion-app>
</template>
