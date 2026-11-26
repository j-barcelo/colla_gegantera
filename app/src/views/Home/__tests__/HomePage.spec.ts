import { mount } from '@vue/test-utils';
import type { EventItem } from '@shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { i18n } from '../../../i18n';
import HomePage from '../HomePage.vue';

const navigateMock = vi.fn();
vi.mock('@ionic/vue', async () => {
  const actual = await vi.importActual('@ionic/vue');
  return {
    ...actual,
    onIonViewWillEnter: vi.fn(),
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
const fetchEventsMock = vi.fn().mockResolvedValue([]);
const fetchEventMock = vi.fn();
const updateAttendanceMock = vi.fn().mockResolvedValue({});
const notifyMock = vi.fn();

vi.mock('@shared', async () => {
  const actual = await vi.importActual<typeof import('@shared')>('@shared');
  return {
    ...actual,
    useAuth: () => ({ isAdmin: isAdminMock }),
    useEvents: () => ({
      events: eventsMock,
      isLoading: isLoadingEventsMock,
      error: eventsErrorMock,
      fetchEvents: fetchEventsMock,
      fetchEvent: fetchEventMock,
      updateAttendance: updateAttendanceMock,
    }),
    useNotification: () => ({ notify: notifyMock }),
  };
});

const buildSampleEvent = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 7,
  edition: null,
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
        },
      },
    });

  it('renders home header, fetches events on mount, and hides admin button for members', () => {
    const wrapper = mountHomePage();
    const expectedDay = String(new Date().getDate()).padStart(2, '0');

    expect(wrapper.find('h1').text()).toBe(i18n.global.t('home.title'));
    expect(wrapper.find('button[aria-haspopup="listbox"]').text()).toContain(i18n.global.t('home.filters.all'));
    expect(wrapper.find('.c-home-page__cal-num').text()).toBe(expectedDay);
    expect(wrapper.findComponent({ name: 'EventsList' }).exists()).toBe(true);
    expect(wrapper.find(`button[aria-label="${i18n.global.t('home.adminPanelAriaLabel')}"]`).exists()).toBe(false);
    expect(fetchEventsMock).toHaveBeenCalledWith('all', undefined);
  });

  it('shows admin icon button and navigates to admin users when user is admin', async () => {
    isAdminMock.value = true;
    const wrapper = mountHomePage();

    const adminBtn = wrapper.find(`button[aria-label="${i18n.global.t('home.adminPanelAriaLabel')}"]`);
    expect(adminBtn.exists()).toBe(true);

    await adminBtn.trigger('click');
    expect(navigateMock).toHaveBeenCalledWith('/admin/users', 'forward', 'push', expect.anything());
  });

  it('toggles event type filter menu, updates label, and refetches events', async () => {
    const wrapper = mountHomePage();

    const filterBtn = wrapper.find('button[aria-haspopup="listbox"]');
    await filterBtn.trigger('click');

    const rehearsalOption = wrapper.find('button[data-filter-id="assaig"]');

    expect(rehearsalOption.exists()).toBe(true);
    expect(rehearsalOption.text()).toBe(i18n.global.t('home.filters.assaig'));
    await rehearsalOption.trigger('click');

    expect(wrapper.find('ul').exists()).toBe(false);
    expect(filterBtn.text()).toContain(i18n.global.t('home.filters.assaig'));
    expect(fetchEventsMock).toHaveBeenLastCalledWith('all', 'assaig');
  });

  it('toggles event attendance when EventsList emits toggle-status', async () => {
    const sampleEvent = buildSampleEvent();
    eventsMock.value = [sampleEvent];
    const wrapper = mountHomePage();
    const eventsList = wrapper.findComponent({ name: 'EventsList' });

    await eventsList.vm.$emit('toggle-status', sampleEvent);

    expect(updateAttendanceMock).toHaveBeenCalledWith(7, { status: 'confirmed' });
  });

  it('opens EventDetailModal and loads full event detail when details-event is emitted', async () => {
    const sampleEvent = buildSampleEvent();
    const detailedEvent = buildSampleEvent({
      attendees: [{ id: 1, name: 'Miquel', surname: 'Pons', avatar: null, companions_count: 0, performance_role: 'Portadors' }],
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
});
