<script setup lang="ts">
import AdminUsersSection from '@/components/AdminUsersSection/AdminUsersSection.vue';
import SafeAreaStrip from '@/components/SafeAreaStrip/SafeAreaStrip.vue';
import { slideFromLeftTransition } from '@/utils/pageTransitions';
import { createGesture, IonContent, IonPage, useIonRouter } from '@ionic/vue';
import { nextTick, onMounted, onUnmounted, ref } from 'vue';

const ionRouter = useIonRouter();
const pageRef = ref<InstanceType<typeof IonPage> | null>(null);
const isModalOpen = ref(false);

const handleGoBack = (): void => {
  ionRouter.navigate('/tabs/home', 'back', 'pop', slideFromLeftTransition);
};

let backGesture: ReturnType<typeof createGesture> | null = null;

onMounted(async () => {
  await nextTick();
  const pageEl = (pageRef.value as unknown as { $el?: HTMLElement })?.$el ?? (pageRef.value as unknown as HTMLElement);
  if (pageEl) {
    backGesture = createGesture({
      el: pageEl,
      gestureName: 'swipe-back-from-admin',
      direction: 'x',
      threshold: 20,
      gesturePriority: 40,
      onEnd: (detail) => {
        // El dit es mou cap a l'esquerra (deltaX negatiu)
        if ((detail.deltaX < -70 || (detail.deltaX < -30 && detail.velocityX < -0.3)) && !isModalOpen.value) {
          handleGoBack();
        }
      },
    });
    backGesture.enable();
  }
});

onUnmounted(() => {
  backGesture?.destroy();
});
</script>

<template>
  <ion-page ref="pageRef" class="c-admin-page">
    <SafeAreaStrip position="top" variant="light" />

    <ion-content class="c-admin-page__content">
      <AdminUsersSection @modal-open="isModalOpen = $event" @back="handleGoBack" />
    </ion-content>

    <SafeAreaStrip position="bottom" variant="light" />
  </ion-page>
</template>

<style lang="scss" src="./AdminUsersPage.scss"></style>
