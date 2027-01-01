import type { EventItem } from '@shared';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { t } from '@shared/modules/i18n/instance';
import HomePage from '@/modules/events/views/Home/HomePage.vue';

const alertPresentMock = vi.fn().mockResolvedValue(undefined);
let lastAlertConfig: { buttons?: Array<{ text: string; role?: string; handler?: () => Promise<void> }> } | null = null;

const navigateMock = vi.fn();
vi.mock('@ionic/vue', async () => {
  const actual = await vi.importActual('@ionic/vue');
  const { onMounted } = await import('vue');
  return {
    ...actual,
    alertController: {
      create: vi.fn(async (config) => {
        lastAlertConfig = config;
        return { present: alertPresentMock };
      }),
    },
    onIonViewWillEnter: vi.fn((callback: () => void) => {
      onMounted(callback);
    }),
    useIonRouter: () => ({
      navigate: navigateMock,
    }),
    createGesture: () => ({
      enable: vi.fn(),
      destroy: vi.fn(),
    }),
  };
});

const isAdminMock = ref(false);
const eventsMock = ref<EventItem[]>([]);
const isLoadingEventsMock = ref(false);
const eventsErrorMock = ref<string | null>(null);
const calendarEventsMock = ref<EventItem[]>([]);
const isLoadingCalendarMock = ref(false);
const calendarErrorMock = ref<string | null>(null);
const fetchEventsMock = vi.fn().mockResolvedValue([]);
const fetchCalendarYearMock = vi.fn().mockResolvedValue([]);
const fetchEventMock = vi.fn();
const createEventMock = vi.fn();
const updateEventMock = vi.fn();
const deleteEventMock = vi.fn().mockResolvedValue(undefined);
const updateAttendanceMock = vi.fn().mockResolvedValue({});
const notifyMock = vi.fn();

vi.mock('@/modules/auth/composables/useAuth', () => ({
  useAuth: () => ({ isAdmin: isAdminMock }),
}));

vi.mock('@shared', async () => {
  const actual = await vi.importActual<typeof import('@shared')>('@shared');
  return {
    ...actual,
    useEvents: () => ({
      events: eventsMock,
      isLoading: isLoadingEventsMock,
      error: eventsErrorMock,
      calendarEvents: calendarEventsMock,
      isLoadingCalendar: isLoadingCalendarMock,
      calendarError: calendarErrorMock,
      fetchEvents: fetchEventsMock,
      fetchCalendarYear: fetchCalendarYearMock,
      fetchEvent: fetchEventMock,
      createEvent: createEventMock,
      updateEvent: updateEventMock,
      deleteEvent: deleteEventMock,
      updateAttendance: updateAttendanceMock,
    }),
    useNotification: () => ({ notify: notifyMock }),
  };
});

const buildSampleEvent = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 7,
  title: 'Trobada Test',
  description: null,
  image: null,
  itinerary: [],
  type: 'trobada',
  start_date: '2027-01-10T10:00:00Z',
  end_date: null,
  attendance_deadline: null,
  location: 'Inca',
  map_url: null,
  is_public: true,
  confirmed: false,
  user_attendance_status: 'pending',
  user_attendance: null,
  attendees_count: 3,
  carriers_count: 2,
  musicians_count: 1,
  created_at: null,
  updated_at: null,
  ...overrides,
});

describe('HomePage.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isAdminMock.value = false;
    eventsMock.value = [];
    isLoadingEventsMock.value = false;
    eventsErrorMock.value = null;
    fetchEventMock.mockResolvedValue(buildSampleEvent());
  });

  const mountHomePage = () =>
    mount(HomePage, {
      global: {
        stubs: {
          'ion-page': { template: '<div><slot /></div>' },
          'ion-content': { template: '<div><slot /></div>' },
          'ion-icon': true,
          EventsList: true,
          EventDetailModal: true,
          AttendanceConfirmModal: true,
          CreateEventModal: true,
        },
      },
    });

  it('renders home header, fetches events on mount, and hides admin button for members', () => {
    const wrapper = mountHomePage();
    const expectedDay = String(new Date().getDate()).padStart(2, '0');

    expect(wrapper.find('h1').text()).toBe(t('home.title'));
    expect(wrapper.find('.c-filter-dropdown__trigger').text()).toContain(t('home.filters.all'));
    expect(wrapper.find('.c-home-page__cal-num').text()).toBe(expectedDay);
    expect(wrapper.findComponent({ name: 'EventsList' }).exists()).toBe(true);
    expect(wrapper.find(`button[aria-label="${t('home.adminPanelAriaLabel')}"]`).exists()).toBe(false);
    expect(fetchEventsMock).toHaveBeenCalledWith('all', undefined);
  });

  it('shows admin icon button and navigates to admin users when user is admin', async () => {
    isAdminMock.value = true;
    const wrapper = mountHomePage();

    const adminBtn = wrapper.find(`button[aria-label="${t('home.adminPanelAriaLabel')}"]`);
    expect(adminBtn.exists()).toBe(true);

    await adminBtn.trigger('click');
    expect(navigateMock).toHaveBeenCalledWith('/admin', 'forward', 'push', expect.anything());
  });

  it('toggles event type filter menu, updates label, and refetches events', async () => {
    const wrapper = mountHomePage();

    const filterBtn = wrapper.find('.c-filter-dropdown__trigger');
    await filterBtn.trigger('click');

    const rehearsalOption = wrapper.find('button[data-filter-id="assaig"]');

    expect(rehearsalOption.exists()).toBe(true);
    expect(rehearsalOption.text()).toBe(t('home.filters.assaig'));
    await rehearsalOption.trigger('click');

    expect(wrapper.find('ul').exists()).toBe(false);
    expect(filterBtn.text()).toContain(t('home.filters.assaig'));
    expect(fetchEventsMock).toHaveBeenLastCalledWith('all', 'assaig');
  });

  it('opens confirmation modal flow on confirm and updates attendance directly on decline', async () => {
    const sampleEvent = buildSampleEvent();
    const confirmedEvent = buildSampleEvent({
      confirmed: true,
      user_attendance_status: 'confirmed',
      attendees_count: 6,
    });
    updateAttendanceMock.mockResolvedValueOnce(confirmedEvent).mockResolvedValueOnce(sampleEvent);

    eventsMock.value = [sampleEvent];
    const wrapper = mountHomePage();
    const eventsList = wrapper.findComponent({ name: 'EventsList' });
    const confirmModal = wrapper.findComponent({ name: 'AttendanceConfirmModal' });

    await eventsList.vm.$emit('update-status', sampleEvent, 'confirmed');

    expect(updateAttendanceMock).not.toHaveBeenCalled();
    expect(confirmModal.props('isOpen')).toBe(true);
    expect(confirmModal.props('step')).toBe('confirm');

    await confirmModal.vm.$emit('confirm', sampleEvent, 2);
    await wrapper.vm.$nextTick();

    expect(updateAttendanceMock).toHaveBeenCalledWith(7, { status: 'confirmed', companions_count: 2 });
    expect(confirmModal.props('step')).toBe('success');
    expect(confirmModal.props('event')).toEqual(confirmedEvent);

    await eventsList.vm.$emit('update-status', sampleEvent, 'declined');

    expect(updateAttendanceMock).toHaveBeenLastCalledWith(7, { status: 'declined' });
  });

  it('optimistically updates selectedEvent and rolls back with error toast on failure', async () => {
    const sampleEvent = buildSampleEvent();
    eventsMock.value = [sampleEvent];
    fetchEventMock.mockResolvedValueOnce(sampleEvent);

    let rejectUpdate!: (err: Error) => void;
    updateAttendanceMock.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectUpdate = reject;
        }),
    );

    const wrapper = mountHomePage();
    await wrapper.findComponent({ name: 'EventsList' }).vm.$emit('details-event', sampleEvent);
    await wrapper.vm.$nextTick();

    const modal = wrapper.findComponent({ name: 'EventDetailModal' });
    modal.vm.$emit('update-status', sampleEvent, 'declined');
    await wrapper.vm.$nextTick();

    expect((modal.props('event') as EventItem).user_attendance_status).toBe('declined');

    rejectUpdate(new Error('Network error'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect((modal.props('event') as EventItem).user_attendance_status).toBe('pending');
    expect(notifyMock).toHaveBeenCalledWith({ variant: 'danger', message: 'Network error' });
  });

  it('opens EventDetailModal and loads full event detail when details-event is emitted', async () => {
    const sampleEvent = buildSampleEvent();
    const detailedEvent = buildSampleEvent({
      attendees: [
        { id: 1, name: 'Miquel', surname: 'Pons', avatar: null, companions_count: 0, performance_role: 'Portadors' },
      ],
    });
    fetchEventMock.mockResolvedValueOnce(detailedEvent);

    eventsMock.value = [sampleEvent];
    const wrapper = mountHomePage();
    const eventsList = wrapper.findComponent({ name: 'EventsList' });

    await eventsList.vm.$emit('details-event', sampleEvent);

    expect(fetchEventMock).toHaveBeenCalledWith(7);
    const modal = wrapper.findComponent({ name: 'EventDetailModal' });
    expect(modal.props('isOpen')).toBe(true);
  });

  it('hides top header on scroll down while keeping sub-bar visible, and restores on scroll up', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(1000);
      const wrapper = mountHomePage();
      const content = wrapper.find('.c-home-page__content');

      expect(wrapper.find('.c-home-page__top').classes()).not.toContain('c-home-page__top--hidden');
      expect(wrapper.find('.c-home-page__sub-bar').exists()).toBe(true);

      await content.element.dispatchEvent(new CustomEvent('ion-scroll', { detail: { scrollTop: 80, deltaY: 20 } }));
      await wrapper.vm.$nextTick();

      expect(wrapper.find('.c-home-page__top').classes()).toContain('c-home-page__top--hidden');
      expect(wrapper.find('.c-home-page__header').classes()).toContain('c-home-page__header--compact');
      expect(wrapper.find('.c-home-page__sub-bar').exists()).toBe(true);

      vi.setSystemTime(1500);
      await content.element.dispatchEvent(new CustomEvent('ion-scroll', { detail: { scrollTop: 50, deltaY: -20 } }));
      await wrapper.vm.$nextTick();

      expect(wrapper.find('.c-home-page__top').classes()).not.toContain('c-home-page__top--hidden');
      expect(wrapper.find('.c-home-page__header').classes()).not.toContain('c-home-page__header--compact');

      vi.setSystemTime(2000);
      await content.element.dispatchEvent(new CustomEvent('ion-scroll', { detail: { scrollTop: 90, deltaY: 20 } }));
      await wrapper.vm.$nextTick();
      expect(wrapper.find('.c-home-page__top').classes()).toContain('c-home-page__top--hidden');

      await wrapper.find('.c-filter-dropdown__trigger').trigger('click');
      await wrapper.find('button[data-filter-id="assaig"]').trigger('click');

      expect(wrapper.find('.c-home-page__top').classes()).not.toContain('c-home-page__top--hidden');
      expect(wrapper.find('.c-home-page__header').classes()).not.toContain('c-home-page__header--compact');
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows create event FAB only for admins, opens floating type menu, and launches CreateEventModal', async () => {
    const memberWrapper = mountHomePage();
    expect(memberWrapper.find('[data-testid="create-event-fab"]').exists()).toBe(false);

    isAdminMock.value = true;
    createEventMock.mockResolvedValueOnce(buildSampleEvent({ id: 22, title: 'Nou Assaig' }));
    const adminWrapper = mountHomePage();

    const fab = adminWrapper.find('[data-testid="create-event-fab"]');
    expect(fab.exists()).toBe(true);
    expect(adminWrapper.find('[data-testid="create-event-menu"]').exists()).toBe(false);

    await fab.trigger('click');
    expect(adminWrapper.find('[data-testid="create-event-menu"]').exists()).toBe(true);
    expect(adminWrapper.find('[data-testid="create-event-option-assaig"]').exists()).toBe(true);
    expect(adminWrapper.find('[data-testid="create-event-option-trobada"]').exists()).toBe(true);
    expect(adminWrapper.find('[data-testid="create-event-option-reunio"]').exists()).toBe(true);

    await adminWrapper.find('[data-testid="create-event-option-assaig"]').trigger('click');
    expect(adminWrapper.find('[data-testid="create-event-menu"]').exists()).toBe(false);

    const createModal = adminWrapper.findComponent({ name: 'CreateEventModal' });
    expect(createModal.props('isOpen')).toBe(true);
    expect(createModal.props('initialType')).toBe('assaig');

    const payload = {
      type: 'assaig' as const,
      title: 'Nou Assaig',
      start_date: '2027-02-01T19:00',
      location: 'Inca',
    };
    await createModal.vm.$emit('submit', payload);
    await adminWrapper.vm.$nextTick();

    expect(createEventMock).toHaveBeenCalledWith(payload);
    expect(createModal.props('isOpen')).toBe(false);
    expect(notifyMock).toHaveBeenCalledWith(expect.objectContaining({ variant: 'primary' }));
  });

  it('allows admin to edit and delete an event from EventDetailModal', async () => {
    isAdminMock.value = true;
    const attendees = [
      { id: 1, name: 'Miquel', surname: 'Pons', avatar: null, companions_count: 0, performance_role: 'Portadors' },
    ];
    const sampleEvent = buildSampleEvent({ id: 15, title: 'Trobada editable', attendees });
    const updatedEvent = buildSampleEvent({ id: 15, title: 'Trobada editada', attendees: undefined });
    fetchEventMock.mockResolvedValueOnce(sampleEvent);
    updateEventMock.mockResolvedValueOnce(updatedEvent);
    eventsMock.value = [sampleEvent];

    const wrapper = mountHomePage();
    const eventsList = wrapper.findComponent({ name: 'EventsList' });
    const detailModal = wrapper.findComponent({ name: 'EventDetailModal' });
    const formModal = wrapper.findComponent({ name: 'CreateEventModal' });

    eventsList.vm.$emit('details-event', sampleEvent);
    await wrapper.vm.$nextTick();

    expect(detailModal.props('isOpen')).toBe(true);
    expect(detailModal.props('canManage')).toBe(true);

    await detailModal.vm.$emit('edit', sampleEvent);
    await wrapper.vm.$nextTick();
    expect(formModal.props('isOpen')).toBe(true);
    expect(detailModal.props('isOpen')).toBe(true);
    expect(formModal.props('event')).toEqual(sampleEvent);

    await formModal.vm.$emit('submit', {
      type: 'trobada',
      title: 'Trobada editada',
      start_date: '2027-01-10T10:00',
      location: 'Inca',
    });
    await wrapper.vm.$nextTick();

    expect(updateEventMock).toHaveBeenCalledWith(15, expect.objectContaining({ title: 'Trobada editada' }));
    expect(formModal.props('isOpen')).toBe(false);
    expect(detailModal.props('isOpen')).toBe(true);
    expect((detailModal.props('event') as EventItem).title).toBe('Trobada editada');
    expect((detailModal.props('event') as EventItem).attendees).toEqual(attendees);

    await detailModal.vm.$emit('delete', sampleEvent);
    expect(alertPresentMock).toHaveBeenCalled();

    const destructiveBtn = lastAlertConfig?.buttons?.find((btn) => btn.role === 'destructive');
    await destructiveBtn?.handler?.();

    expect(deleteEventMock).toHaveBeenCalledWith(15);
  });

  it('toggles between list view and calendar view when clicking the view toggle button', async () => {
    const wrapper = mountHomePage();

    expect(wrapper.findComponent({ name: 'EventsList' }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: 'EventsCalendar' }).exists()).toBe(false);

    const toggleBtn = wrapper.find('[data-testid="toggle-view-mode"]');
    await toggleBtn.trigger('click');

    expect(wrapper.findComponent({ name: 'EventsCalendar' }).exists()).toBe(true);
    expect(wrapper.find('.c-home-page__content').classes()).toContain('c-home-page__content--calendar');
    expect(fetchCalendarYearMock).toHaveBeenCalledTimes(1);

    await toggleBtn.trigger('click');
    expect(wrapper.findComponent({ name: 'EventsList' }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: 'EventsCalendar' }).exists()).toBe(false);
    expect(fetchEventsMock).toHaveBeenCalledTimes(1);
  });

  it('fetches calendar events only when changing to a different year', async () => {
    const wrapper = mountHomePage();
    await wrapper.find('[data-testid="toggle-view-mode"]').trigger('click');
    const currentYear = new Date().getFullYear();
    expect(fetchCalendarYearMock).toHaveBeenCalledWith(currentYear, undefined);
    fetchCalendarYearMock.mockClear();

    const calendar = wrapper.findComponent({ name: 'EventsCalendar' });
    calendar.vm.$emit('month-change', `${currentYear}-02`);
    calendar.vm.$emit('month-change', `${currentYear}-03`);
    await wrapper.vm.$nextTick();

    expect(fetchCalendarYearMock).not.toHaveBeenCalled();

    calendar.vm.$emit('month-change', `${currentYear + 1}-01`);
    await wrapper.vm.$nextTick();

    expect(fetchCalendarYearMock).toHaveBeenCalledTimes(1);
    expect(fetchCalendarYearMock).toHaveBeenCalledWith(currentYear + 1, undefined);
  });

  it('renders both EventsList and EventsCalendar simultaneously on desktop viewports', async () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      media: '(min-width: 1024px)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as typeof window.matchMedia;

    try {
      isAdminMock.value = true;
      eventsMock.value = [buildSampleEvent({ id: 1 }), buildSampleEvent({ id: 2 })];
      const wrapper = mountHomePage();
      await wrapper.vm.$nextTick();

      expect(wrapper.findComponent({ name: 'EventsList' }).exists()).toBe(true);
      expect(wrapper.findComponent({ name: 'EventsCalendar' }).exists()).toBe(true);
      expect(wrapper.find('.c-home-page__header-main').text()).toContain(t('home.title'));
      expect(wrapper.find('.c-home-page__header-aside [data-testid="create-event-desktop-btn"]').exists()).toBe(true);
      expect(wrapper.find('[data-testid="home-events-counter"]').text()).toContain(`2 ${t('home.counterSuffix')}`);
      expect(fetchCalendarYearMock).toHaveBeenCalled();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
