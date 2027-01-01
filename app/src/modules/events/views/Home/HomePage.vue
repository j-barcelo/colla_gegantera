<script setup lang="ts">
import { useDesktopViewport } from '@/core/composables/useDesktopViewport';
import { slideFromLeftTransition } from '@/core/utils/pageTransitions';
import { useAuth } from '@/modules/auth/composables/useAuth';
import AttendanceConfirmModal from '@/modules/events/components/AttendanceConfirmModal/AttendanceConfirmModal.vue';
import CreateEventModal from '@/modules/events/components/CreateEventModal/CreateEventModal.vue';
import EventDetailModal from '@/modules/events/components/EventDetailModal/EventDetailModal.vue';
import EventsCalendar from '@/modules/events/components/EventsCalendar/EventsCalendar.vue';
import EventsList from '@/modules/events/components/EventsList/EventsList.vue';
import {
  alertController,
  createGesture,
  IonContent,
  IonIcon,
  IonPage,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue';
import {
  AppButton,
  AppFilterDropdown,
  applyOptimisticAttendance,
  extractApiError,
  iconAdd,
  iconAdminPanelSettings,
  iconCalendar,
  iconClose,
  iconFormatListBulleted,
  iconNotifications,
  useEvents,
  useNotification,
  useTrustedCollas,
  type AttendanceStatus,
  type CreateEventPayload,
  type EventItem,
  type EventType,
  type EventTypeFilter,
  type UpdateEventPayload,
  t,
} from '@shared';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

const ionRouter = useIonRouter();
const { isAdmin } = useAuth();
const { isDesktop } = useDesktopViewport();
const {
  events,
  isLoading,
  error,
  lastSharedCollaDeliveries,
  calendarEvents,
  isLoadingCalendar,
  calendarError,
  fetchEvents,
  fetchCalendarYear,
  fetchEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  updateAttendance,
} = useEvents();
const { sendableCollas, fetchTrustedCollas } = useTrustedCollas();
const { notify } = useNotification();
const pageRef = ref<InstanceType<typeof IonPage> | null>(null);
const contentRef = ref<InstanceType<typeof IonContent> | null>(null);
const listPaneRef = ref<HTMLElement | null>(null);

let swipeGesture: ReturnType<typeof createGesture> | null = null;

const goToAdmin = () => {
  if (isAdmin.value) {
    ionRouter.navigate('/admin', 'forward', 'push', slideFromLeftTransition);
  }
};

const activeFilter = ref<EventTypeFilter>('all');
const viewMode = ref<'list' | 'calendar'>('list');
const calendarYear = ref(new Date().getFullYear());
const isTopHeaderHidden = ref(false);
const selectedEvent = ref<EventItem | null>(null);
const isDetailOpen = ref(false);
const confirmingEvent = ref<EventItem | null>(null);
const confirmStep = ref<'confirm' | 'success'>('confirm');
const isConfirmModalOpen = ref(false);
const isSubmittingConfirm = ref(false);
const CREATE_EVENT_TYPES: readonly EventType[] = ['assaig', 'trobada', 'reunio'];

const isCreateMenuOpen = ref(false);
const selectedCreateType = ref<EventType>('trobada');
const editingEvent = ref<EventItem | null>(null);
const isCreateModalOpen = ref(false);
const isSavingEvent = ref(false);
const createEventError = ref('');

const toggleCreateMenu = (): void => {
  isCreateMenuOpen.value = !isCreateMenuOpen.value;
};

const closeCreateMenu = (): void => {
  isCreateMenuOpen.value = false;
};

const selectCreateType = (type: EventType): void => {
  editingEvent.value = null;
  selectedCreateType.value = type;
  isCreateMenuOpen.value = false;
  createEventError.value = '';
  isCreateModalOpen.value = true;
  if (type === 'trobada' && isAdmin.value) {
    void fetchTrustedCollas().catch(() => undefined);
  }
};

const closeCreateModal = (): void => {
  isCreateModalOpen.value = false;
  editingEvent.value = null;
  createEventError.value = '';
};

const handleEditEvent = (event: EventItem): void => {
  editingEvent.value = event;
  selectedCreateType.value = event.type;
  createEventError.value = '';
  isCreateModalOpen.value = true;
  if (event.type === 'trobada' && isAdmin.value) {
    void fetchTrustedCollas().catch(() => undefined);
  }
};

const handleDeleteEvent = async (event: EventItem): Promise<void> => {
  const alert = await alertController.create({
    header: t('events.detailModal.deleteConfirmHeader'),
    message: t('events.detailModal.deleteConfirmMessage', { title: event.title }),
    buttons: [
      { text: t('common.cancel'), role: 'cancel' },
      {
        text: t('common.delete'),
        role: 'destructive',
        handler: async () => {
          try {
            await deleteEvent(event.id);
            closeEventDetail();
            refreshCalendarIfVisible();
            notify({
              variant: 'primary',
              message: t('events.detailModal.deleteSuccess'),
            });
          } catch (err: unknown) {
            const message = err instanceof Error ? err.message : t('events.detailModal.deleteError');
            notify({
              variant: 'danger',
              message,
            });
          }
        },
      },
    ],
  });

  await alert.present();
};

const handleSaveEvent = async (payload: CreateEventPayload | UpdateEventPayload): Promise<void> => {
  isSavingEvent.value = true;
  createEventError.value = '';
  const targetEvent = editingEvent.value;
  const fallbackErrorKey = targetEvent ? 'events.createModal.updateError' : 'events.createModal.createError';

  try {
    if (targetEvent) {
      const updated = await updateEvent(targetEvent.id, payload as UpdateEventPayload);
      if (selectedEvent.value?.id === updated.id) {
        selectedEvent.value = {
          ...selectedEvent.value,
          ...updated,
          attendees: updated.attendees ?? selectedEvent.value.attendees,
        };
      }
      isCreateModalOpen.value = false;
      editingEvent.value = null;
      refreshCalendarIfVisible();
      notify({
        variant: 'primary',
        message: t('events.createModal.updateSuccess'),
      });
    } else {
      await createEvent(payload);
      isCreateModalOpen.value = false;
      refreshCalendarIfVisible();
      const failedCollas = (lastSharedCollaDeliveries?.value ?? [])
        .filter((delivery) => delivery.status === 'failed')
        .map((delivery) => delivery.colla_name);

      if (failedCollas.length > 0) {
        notify({
          variant: 'danger',
          message: t('events.createModal.sharedCollasPartialFailure', { collas: failedCollas.join(', ') }),
        });
      } else {
        notify({
          variant: 'primary',
          message: t('events.createModal.createSuccess'),
        });
      }
    }
  } catch (err: unknown) {
    createEventError.value = extractApiError(err, t(fallbackErrorKey));
  } finally {
    isSavingEvent.value = false;
  }
};

const SCROLL_HIDE_THRESHOLD = 24;
const SCROLL_DELTA_THRESHOLD = 6;
const SCROLL_TOGGLE_COOLDOWN_MS = 320;
let lastScrollTop = 0;
let lastHeaderToggleAt = 0;

const handleContentScroll = (event: CustomEvent<{ scrollTop?: number; deltaY?: number }>): void => {
  if (isDesktop.value) return;

  const scrollTop = event.detail?.scrollTop ?? 0;
  const deltaY = event.detail?.deltaY ?? scrollTop - lastScrollTop;
  lastScrollTop = scrollTop;

  if (scrollTop <= 8) {
    isTopHeaderHidden.value = false;
    return;
  }

  const now = Date.now();
  if (now - lastHeaderToggleAt < SCROLL_TOGGLE_COOLDOWN_MS) return;

  if (deltaY > SCROLL_DELTA_THRESHOLD && scrollTop > SCROLL_HIDE_THRESHOLD && !isTopHeaderHidden.value) {
    isTopHeaderHidden.value = true;
    lastHeaderToggleAt = now;
    return;
  }

  if (deltaY < -SCROLL_DELTA_THRESHOLD && isTopHeaderHidden.value) {
    isTopHeaderHidden.value = false;
    lastHeaderToggleAt = now;
  }
};

const currentDayNumber = computed(() => String(new Date().getDate()).padStart(2, '0'));

const filterOptions = computed(() => [
  { id: 'assaig' as const, label: t('home.filters.assaig') },
  { id: 'trobada' as const, label: t('home.filters.trobada') },
  { id: 'reunio' as const, label: t('home.filters.reunio') },
  { id: 'all' as const, label: t('home.filters.all') },
]);

const loadEvents = async (): Promise<void> => {
  const typeFilter = activeFilter.value === 'all' ? undefined : activeFilter.value;
  try {
    await fetchEvents('all', typeFilter);
  } catch {
    // Error state is handled reactively by useEvents
  }
};

const loadCalendarYear = async (year: number): Promise<void> => {
  calendarYear.value = year;
  const typeFilter = activeFilter.value === 'all' ? undefined : activeFilter.value;
  try {
    await fetchCalendarYear(year, typeFilter);
  } catch {
    // Error state is handled reactively by useEvents
  }
};

const refreshCalendarIfVisible = (): void => {
  if (isDesktop.value || viewMode.value === 'calendar') {
    void loadCalendarYear(calendarYear.value);
  }
};

const handleCalendarMonthChange = (monthKey: string): void => {
  const year = Number(monthKey.slice(0, 4));
  if (!Number.isNaN(year) && year !== calendarYear.value) {
    void loadCalendarYear(year);
  }
};

const resetScrollHeader = (): void => {
  isTopHeaderHidden.value = false;
  lastScrollTop = 0;
  lastHeaderToggleAt = 0;
};

const resetViewScroll = (): void => {
  resetScrollHeader();
  const el = (contentRef.value as unknown as { $el?: { scrollToTop?: (duration?: number) => Promise<void> } })?.$el;
  void el?.scrollToTop?.(0);
  listPaneRef.value?.scrollTo?.({ top: 0 });
};

const toggleViewMode = (): void => {
  viewMode.value = viewMode.value === 'list' ? 'calendar' : 'list';
  resetViewScroll();
  if (viewMode.value === 'calendar') {
    void loadCalendarYear(calendarYear.value);
  }
};

const handleFilterChange = async (): Promise<void> => {
  resetViewScroll();
  if (isDesktop.value || viewMode.value === 'calendar') {
    await Promise.all([loadEvents(), loadCalendarYear(calendarYear.value)]);
    return;
  }
  await loadEvents();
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

const closeConfirmModal = (): void => {
  isConfirmModalOpen.value = false;
  confirmingEvent.value = null;
  confirmStep.value = 'confirm';
  isSubmittingConfirm.value = false;
};

const handleConfirmAttendance = async (event: EventItem, companionsCount: number): Promise<void> => {
  isSubmittingConfirm.value = true;

  try {
    const updated = await updateAttendance(event.id, {
      status: 'confirmed',
      companions_count: companionsCount,
    });

    if (selectedEvent.value?.id === updated.id) {
      selectedEvent.value = updated;
    }

    confirmingEvent.value = updated;
    confirmStep.value = 'success';
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : t('events.attendanceUpdateError');
    notify({
      variant: 'danger',
      message,
    });
  } finally {
    isSubmittingConfirm.value = false;
  }
};

const handleUpdateStatus = async (event: EventItem, status: AttendanceStatus): Promise<void> => {
  if (status === 'confirmed') {
    confirmingEvent.value = event;
    confirmStep.value = 'confirm';
    isConfirmModalOpen.value = true;
    return;
  }

  const previousSelected = selectedEvent.value?.id === event.id ? selectedEvent.value : null;

  if (selectedEvent.value?.id === event.id) {
    selectedEvent.value = applyOptimisticAttendance(selectedEvent.value, status);
  }

  try {
    const updated = await updateAttendance(event.id, { status });

    if (selectedEvent.value?.id === updated.id) {
      selectedEvent.value = updated;
    }
  } catch (err: unknown) {
    if (previousSelected && selectedEvent.value?.id === event.id) {
      selectedEvent.value = previousSelected;
    }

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
  resetScrollHeader();
  if (isDesktop.value) {
    await Promise.all([loadEvents(), loadCalendarYear(calendarYear.value)]);
    return;
  }
  await loadEvents();
});

watch(isDesktop, (desktop) => {
  if (desktop) {
    resetScrollHeader();
    void loadCalendarYear(calendarYear.value);
  }
});

onMounted(async () => {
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
    <header class="c-home-page__header" :class="{ 'c-home-page__header--compact': isTopHeaderHidden }">
      <div class="c-home-page__header-main">
        <div class="c-home-page__top" :class="{ 'c-home-page__top--hidden': isTopHeaderHidden }" :inert="isTopHeaderHidden">
          <div class="c-home-page__top-inner" :class="{ 'c-home-page__top-inner--hidden': isTopHeaderHidden }">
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
          </div>
        </div>

        <div class="c-home-page__sub-bar">
          <AppFilterDropdown
            v-model="activeFilter"
            :options="filterOptions"
            :fallback-label="t('home.filters.all')"
            @update:model-value="handleFilterChange"
          />

          <div class="c-home-page__counter" data-testid="home-events-counter">
            <span class="c-home-page__count-value">{{ events.length }}</span>
            {{ events.length === 1 ? t('home.counterSuffixSingular') : t('home.counterSuffix') }}
          </div>

          <button
            type="button"
            class="c-home-page__toggle-btn"
            data-testid="toggle-view-mode"
            :aria-label="viewMode === 'list' ? t('home.calendarViewAriaLabel') : t('home.listViewAriaLabel')"
            @click="toggleViewMode"
          >
            <template v-if="viewMode === 'list'">
              <ion-icon class="c-home-page__toggle-icon" :icon="iconCalendar" aria-hidden="true" />
              <span class="c-home-page__cal-num" aria-hidden="true">{{ currentDayNumber }}</span>
            </template>
            <ion-icon
              v-else
              class="c-home-page__toggle-icon c-home-page__toggle-icon--list"
              :icon="iconFormatListBulleted"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <div class="c-home-page__header-aside">
        <div v-if="isAdmin" class="c-home-page__desktop-action">
          <div
            v-if="isCreateMenuOpen"
            class="c-home-page__desktop-backdrop"
            data-testid="create-event-desktop-backdrop"
            aria-hidden="true"
            @click="closeCreateMenu"
          />

          <AppButton
            type="button"
            variant="outline-dark"
            class="c-home-page__desktop-trigger"
            data-testid="create-event-desktop-btn"
            :aria-expanded="isCreateMenuOpen"
            @click="toggleCreateMenu"
          >
            <ion-icon :icon="isCreateMenuOpen ? iconClose : iconAdd" aria-hidden="true" />
            <span>{{ t('home.createEventAction') }}</span>
          </AppButton>

          <Transition
            enter-active-class="c-home-page__desktop-menu--animating"
            leave-active-class="c-home-page__desktop-menu--animating"
            enter-from-class="c-home-page__desktop-menu--hidden"
            leave-to-class="c-home-page__desktop-menu--hidden"
          >
            <div
              v-if="isCreateMenuOpen"
              class="c-home-page__desktop-menu"
              role="menu"
              data-testid="create-event-desktop-menu"
              :aria-label="t('home.createEventMenuAriaLabel')"
            >
              <button
                v-for="eventType in CREATE_EVENT_TYPES"
                :key="eventType"
                type="button"
                role="menuitem"
                class="c-home-page__desktop-option"
                :data-testid="`create-event-desktop-option-${eventType}`"
                @click="selectCreateType(eventType)"
              >
                <ion-icon :icon="iconAdd" aria-hidden="true" />
                <span>{{ t(`events.createModal.types.${eventType}.title`) }}</span>
              </button>
            </div>
          </Transition>
        </div>
      </div>
    </header>

    <ion-content
      ref="contentRef"
      :fullscreen="true"
      :scroll-y="!isDesktop && viewMode !== 'calendar'"
      :scroll-events="!isDesktop && viewMode !== 'calendar'"
      class="c-home-page__content"
      :class="{
        'c-home-page__content--calendar': !isDesktop && viewMode === 'calendar',
      }"
      @ion-scroll="handleContentScroll"
    >
      <main class="c-home-page__workspace">
        <div v-if="isDesktop || viewMode === 'list'" ref="listPaneRef" class="c-home-page__list-pane">
          <EventsList
            :items="events"
            :is-loading="isLoading"
            :error="error"
            @retry="loadEvents"
            @select-event="openEventDetail"
            @details-event="openEventDetail"
            @update-status="handleUpdateStatus"
          />
        </div>

        <aside
          v-if="isDesktop || viewMode === 'calendar'"
          class="c-home-page__calendar-pane"
          :aria-label="t('home.calendarViewAriaLabel')"
        >
          <EventsCalendar
            :items="calendarEvents"
            :is-loading="isLoadingCalendar"
            :error="calendarError"
            @month-change="handleCalendarMonthChange"
            @retry="loadCalendarYear(calendarYear)"
            @select-event="openEventDetail"
          />
        </aside>
      </main>

      <div
        v-if="isAdmin && isCreateMenuOpen"
        slot="fixed"
        class="c-home-page__fab-backdrop"
        data-testid="create-event-backdrop"
        aria-hidden="true"
        @click="closeCreateMenu"
      />

      <div v-if="isAdmin" slot="fixed" class="c-home-page__fab-container">
        <Transition
          enter-active-class="c-home-page__fab-menu--animating"
          leave-active-class="c-home-page__fab-menu--animating"
          enter-from-class="c-home-page__fab-menu--hidden"
          leave-to-class="c-home-page__fab-menu--hidden"
        >
          <div
            v-if="isCreateMenuOpen"
            class="c-home-page__fab-menu"
            role="menu"
            data-testid="create-event-menu"
            :aria-label="t('home.createEventMenuAriaLabel')"
          >
            <button
              v-for="eventType in CREATE_EVENT_TYPES"
              :key="eventType"
              type="button"
              role="menuitem"
              class="c-home-page__fab-option"
              :data-testid="`create-event-option-${eventType}`"
              @click="selectCreateType(eventType)"
            >
              <ion-icon :icon="iconAdd" aria-hidden="true" />
              <span>{{ t(`events.createModal.types.${eventType}.title`) }}</span>
            </button>
          </div>
        </Transition>

        <button
          type="button"
          class="c-home-page__fab"
          :class="{ 'c-home-page__fab--inverted': viewMode === 'calendar' }"
          data-testid="create-event-fab"
          :aria-expanded="isCreateMenuOpen"
          :aria-label="t('home.createEventAriaLabel')"
          @click="toggleCreateMenu"
        >
          <ion-icon :icon="isCreateMenuOpen ? iconClose : iconAdd" aria-hidden="true" />
        </button>
      </div>
    </ion-content>

    <EventDetailModal
      :is-open="isDetailOpen"
      :event="selectedEvent"
      :can-manage="isAdmin"
      @close="closeEventDetail"
      @edit="handleEditEvent"
      @delete="handleDeleteEvent"
      @update-status="handleUpdateStatus"
      @copy-attendees="handleCopyAttendees"
    />

    <AttendanceConfirmModal
      :is-open="isConfirmModalOpen"
      :event="confirmingEvent"
      :step="confirmStep"
      :is-submitting="isSubmittingConfirm"
      @close="closeConfirmModal"
      @confirm="handleConfirmAttendance"
      @copy-attendees="handleCopyAttendees"
    />

    <CreateEventModal
      :is-open="isCreateModalOpen"
      :initial-type="selectedCreateType"
      :event="editingEvent"
      :linked-collas="sendableCollas"
      :is-saving="isSavingEvent"
      :error-message="createEventError"
      @close="closeCreateModal"
      @submit="handleSaveEvent"
    />
  </ion-page>
</template>

<style lang="scss" src="./HomePage.scss"></style>
