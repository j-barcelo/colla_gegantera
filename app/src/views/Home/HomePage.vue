<script setup lang="ts">
import EventDetailModal from '@/components/EventDetailModal/EventDetailModal.vue';
import EventsList from '@/components/EventsList/EventsList.vue';
import { slideFromLeftTransition } from '@/utils/pageTransitions';
import { createGesture, IonContent, IonIcon, IonPage, onIonViewWillEnter, useIonRouter } from '@ionic/vue';
import {
  AppFilterDropdown,
  iconAdminPanelSettings,
  iconCalendar,
  iconNotifications,
  useAuth,
  useEvents,
  useNotification,
  type EventItem,
  type EventTypeFilter,
} from '@shared';
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const ionRouter = useIonRouter();
const { isAdmin } = useAuth();
const { events, isLoading, error, fetchEvents, fetchEvent, updateAttendance } = useEvents();
const { notify } = useNotification();
const pageRef = ref<InstanceType<typeof IonPage> | null>(null);

let swipeGesture: ReturnType<typeof createGesture> | null = null;

const goToAdmin = () => {
  if (isAdmin.value) {
    ionRouter.navigate('/admin/users', 'forward', 'push', slideFromLeftTransition);
  }
};

const activeFilter = ref<EventTypeFilter>('all');
const selectedEvent = ref<EventItem | null>(null);
const isDetailOpen = ref(false);

const currentDayNumber = computed(() => String(new Date().getDate()).padStart(2, '0'));

const filterOptions = computed(() => [
  { id: 'assaig' as const, label: t('home.filters.assaig') },
  { id: 'trobada' as const, label: t('home.filters.trobada') },
  { id: 'reunio' as const, label: t('home.filters.reunio') },
  { id: 'all' as const, label: t('home.filters.all') },
]);

const loadEvents = async (): Promise<void> => {
  try {
    const typeFilter = activeFilter.value === 'all' ? undefined : activeFilter.value;
    await fetchEvents('all', typeFilter);
  } catch {
    // Error state is handled reactively by useEvents
  }
};

const openEventDetail = async (event: EventItem): Promise<void> => {
  selectedEvent.value = event;
  isDetailOpen.value = true;

  try {
    const detailed = await fetchEvent(event.id);
    if (selectedEvent.value?.id === event.id) {
      selectedEvent.value = detailed;
    }
  } catch {
    // Keep summary event visible if background detail refresh fails
  }
};

const closeEventDetail = (): void => {
  isDetailOpen.value = false;
  selectedEvent.value = null;
};

const handleToggleStatus = async (event: EventItem): Promise<void> => {
  const nextStatus = event.confirmed ? 'pending' : 'confirmed';

  try {
    const updated = await updateAttendance(event.id, { status: nextStatus });

    if (selectedEvent.value?.id === updated.id) {
      selectedEvent.value = updated;
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : t('events.attendanceUpdateError');
    notify({
      variant: 'danger',
      message,
    });
  }
};

const handleCopyAttendees = (): void => {
  notify({
    variant: 'primary',
    message: t('events.attendeesCopied'),
  });
};

onIonViewWillEnter(async () => {
  await loadEvents();
});

onMounted(async () => {
  await loadEvents();
  await nextTick();
  const pageEl = (pageRef.value as unknown as { $el?: HTMLElement })?.$el ?? (pageRef.value as unknown as HTMLElement);
  if (pageEl) {
    swipeGesture = createGesture({
      el: pageEl,
      gestureName: 'swipe-to-admin',
      direction: 'x',
      threshold: 15,
      gesturePriority: 40,
      canStart: () => isAdmin.value,
      onEnd: (detail) => {
        if (isAdmin.value && (detail.deltaX > 60 || (detail.deltaX > 30 && detail.velocityX > 0.3))) {
          goToAdmin();
        }
      },
    });
    swipeGesture.enable();
  }
});

onUnmounted(() => {
  swipeGesture?.destroy();
});
</script>

<template>
  <ion-page ref="pageRef" class="c-home-page">
    <header class="c-home-page__header">
      <div class="c-home-page__actions">
        <button
          v-if="isAdmin"
          type="button"
          class="c-home-page__admin-btn"
          :aria-label="t('home.adminPanelAriaLabel')"
          @click="goToAdmin"
        >
          <ion-icon :icon="iconAdminPanelSettings" aria-hidden="true" />
        </button>

        <button
          type="button"
          class="c-home-page__bell-btn"
          :aria-label="t('home.notificationsAriaLabel', { count: 1 })"
        >
          <ion-icon :icon="iconNotifications" aria-hidden="true" />
          <span class="c-home-page__bell-badge" aria-hidden="true">1</span>
        </button>
      </div>

      <h1 class="c-home-page__title">{{ t('home.title') }}</h1>

      <div class="c-home-page__sub-bar">
        <AppFilterDropdown
          v-model="activeFilter"
          :options="filterOptions"
          :fallback-label="t('home.filters.all')"
          @update:model-value="loadEvents"
        />

        <button type="button" class="c-home-page__toggle-btn" :aria-label="t('home.calendarViewAriaLabel')">
          <ion-icon :icon="iconCalendar" aria-hidden="true" />
          <span class="c-home-page__cal-num" aria-hidden="true">{{ currentDayNumber }}</span>
        </button>
      </div>
    </header>

    <ion-content :fullscreen="true" class="c-home-page__content">
      <EventsList
        :items="events"
        :is-loading="isLoading"
        :error="error"
        @retry="loadEvents"
        @select-event="openEventDetail"
        @details-event="openEventDetail"
        @toggle-status="handleToggleStatus"
      />
    </ion-content>

    <EventDetailModal
      :is-open="isDetailOpen"
      :event="selectedEvent"
      @close="closeEventDetail"
      @toggle-status="handleToggleStatus"
      @copy-attendees="handleCopyAttendees"
    />
  </ion-page>
</template>

<style lang="scss" src="./HomePage.scss"></style>
