import { sharedCa, type EventItem } from '@shared';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { i18n } from '@/core/i18n';
import EventsList from '@/modules/events/components/EventsList/EventsList.vue';

const buildEvent = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 99,
  title: 'Trobada de Prova',
  description: null,
  image: null,
  itinerary: [],
  type: 'trobada',
  start_date: '2027-01-01T11:00:00',
  end_date: null,
  attendance_deadline: null,
  location: 'Palma',
  map_url: null,
  is_public: true,
  confirmed: true,
  user_attendance_status: 'confirmed',
  user_attendance: null,
  attendees_count: 15,
  carriers_count: 10,
  musicians_count: 5,
  created_at: null,
  updated_at: null,
  ...overrides,
});

describe('EventsList.vue', () => {
  const mountEventsList = (props: { items?: EventItem[]; isLoading?: boolean; error?: string | null } = {}) =>
    mount(EventsList, {
      props,
      global: {
        stubs: {
          EventCard: true,
        },
      },
    });

  it('renders empty state when no items provided', () => {
    const wrapper = mountEventsList({ items: [] });

    expect(wrapper.findAllComponents({ name: 'EventCard' })).toHaveLength(0);
    expect(wrapper.text()).toContain(i18n.global.t('events.empty'));
  });

  it('renders loading state when loading with empty list', () => {
    const wrapper = mountEventsList({ items: [], isLoading: true });

    expect(wrapper.text()).toContain(i18n.global.t('events.loading'));
  });

  it('renders error state and emits retry when clicked', async () => {
    const errorMessage = sharedCa.feedback.connectionError;
    const wrapper = mountEventsList({ items: [], error: errorMessage });

    expect(wrapper.text()).toContain(errorMessage);
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('retry')).toHaveLength(1);
  });

  it('renders EventCard components with formatted date parts', () => {
    const customItems = [buildEvent()];
    const activeLocale =
      typeof i18n.global.locale === 'string' ? i18n.global.locale : (i18n.global.locale as { value: string }).value;
    const expectedMonth = new Intl.DateTimeFormat(activeLocale, { month: 'long' })
      .format(new Date(customItems[0].start_date))
      .toUpperCase();
    const wrapper = mountEventsList({ items: customItems });
    const cards = wrapper.findAllComponents({ name: 'EventCard' });

    expect(cards).toHaveLength(1);
    expect(cards[0].props('title')).toBe('Trobada de Prova');
    expect(cards[0].props('dayNumber')).toBe('01');
    expect(cards[0].props('monthName')).toBe(expectedMonth);
    expect(cards[0].props('time')).toBe('11:00');
  });

  it.each([
    {
      childEmit: 'click',
      args: [],
      forwardedEvent: 'select-event',
      expectedPayload: (event: EventItem) => [event],
    },
    {
      childEmit: 'click-details',
      args: [],
      forwardedEvent: 'details-event',
      expectedPayload: (event: EventItem) => [event],
    },
    {
      childEmit: 'update-status',
      args: ['declined'],
      forwardedEvent: 'update-status',
      expectedPayload: (event: EventItem) => [event, 'declined'],
    },
  ])(
    'forwards $forwardedEvent when EventCard emits $childEmit',
    async ({ childEmit, args, forwardedEvent, expectedPayload }) => {
      const eventItem = buildEvent();
      const wrapper = mountEventsList({ items: [eventItem] });
      const firstCard = wrapper.findComponent({ name: 'EventCard' });

      await firstCard.vm.$emit(childEmit, ...args);
      expect(wrapper.emitted(forwardedEvent)).toEqual([expectedPayload(eventItem)]);
    },
  );
});
