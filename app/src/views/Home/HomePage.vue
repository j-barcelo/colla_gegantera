<script setup lang="ts">
import EventsList from '@/components/EventsList/EventsList.vue';
import { slideFromLeftTransition } from '@/utils/pageTransitions';
import { createGesture, IonContent, IonIcon, IonPage, onIonViewWillEnter, useIonRouter } from '@ionic/vue';
import {
  iconAdminPanelSettings,
  iconCalendar,
  iconFilterList,
  iconNotifications,
  useAuth,
  useEvents,
  useNotification,
  type EventFilter,
  type EventItem,
} from '@shared';
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const ionRouter = useIonRouter();
const { isAdmin } = useAuth();
const { events, isLoading, error, fetchEvents, updateAttendance } = useEvents();
const { notify } = useNotification();
const pageRef = ref<InstanceType<typeof IonPage> | null>(null);

let swipeGesture: ReturnType<typeof createGesture> | null = null;

const goToAdmin = () => {
  if (isAdmin.value) {
    ionRouter.navigate('/admin/users', 'forward', 'push', slideFromLeftTransition);
  }
};

const activeFilter = ref<EventFilter>('all');
const showFilterMenu = ref(false);

const filterOptions = computed(() => [
  { id: 'all' as const, label: t('home.filters.all') },
  { id: 'confirmed' as const, label: t('home.filters.confirmed') },
  { id: 'pending' as const, label: t('home.filters.pending') },
]);

const activeFilterLabel = computed(() => {
  return filterOptions.value.find((f) => f.id === activeFilter.value)?.label ?? t('home.filters.all');
});

const loadEvents = async (): Promise<void> => {
  try {
    await fetchEvents(activeFilter.value);
  } catch {
    // Error handled by useEvents
  }
};

const selectFilter = async (id: EventFilter): Promise<void> => {
  activeFilter.value = id;
  showFilterMenu.value = false;
  await loadEvents();
};

const handleToggleStatus = async (event: EventItem): Promise<void> => {
  const nextStatus = event.confirmed ? 'pending' : 'confirmed';

  try {
    await updateAttendance(event.id, { status: nextStatus });

    if (activeFilter.value !== 'all') await loadEvents();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : t('events.attendanceUpdateError');
    notify({variant: 'danger', message});
  }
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
        <button
          type="button"
          class="c-home-page__filter-btn"
          :aria-expanded="showFilterMenu"
          aria-haspopup="listbox"
          @click="showFilterMenu = !showFilterMenu"
        >
          <ion-icon :icon="iconFilterList" aria-hidden="true" />
          <span>{{ activeFilterLabel }}</span>
        </button>

        <button type="button" class="c-home-page__toggle-btn" :aria-label="t('home.calendarViewAriaLabel')">
          <ion-icon :icon="iconCalendar" aria-hidden="true" />
          <span class="c-home-page__cal-num" aria-hidden="true">04</span>
        </button>

        <ul v-if="showFilterMenu" class="c-home-page__menu">
          <li
            v-for="f in filterOptions"
            :key="f.id"
            class="c-home-page__menu-item"
            :class="{ 'c-home-page__menu-item--active': activeFilter === f.id }"
          >
            <button type="button" class="c-home-page__menu-btn" :data-filter-id="f.id" @click="selectFilter(f.id)">
              {{ f.label }}
            </button>
          </li>
        </ul>
      </div>
    </header>

    <ion-content :fullscreen="true" class="c-home-page__content">
      <EventsList
        :items="events"
        :is-loading="isLoading"
        :error="error"
        @retry="loadEvents"
        @toggle-status="handleToggleStatus"
      />
    </ion-content>
  </ion-page>
</template>

<style lang="scss" src="./HomePage.scss"></style>
