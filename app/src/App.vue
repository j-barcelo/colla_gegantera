<script setup lang="ts">
import DesktopLayout from '@/core/components/DesktopLayout/DesktopLayout.vue';
import { IonApp, IonRouterOutlet } from '@ionic/vue';
import { AppNotificationHost } from '@shared';
</script>

<template>
  <ion-app>
    <DesktopLayout>
      <ion-router-outlet :animated="false" />
    </DesktopLayout>
    <AppNotificationHost />
  </ion-app>
</template>
