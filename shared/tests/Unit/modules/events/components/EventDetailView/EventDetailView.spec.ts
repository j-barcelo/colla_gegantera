import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { sharedCa } from '../../../../../../src/locales/ca';
import type { EventItem } from '../../../../../../src/modules/events/types/events';
import EventDetailView from '../../../../../../src/modules/events/components/EventDetailView/EventDetailView.vue';

const buildEvent = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 1,
  title: "23ª Trobada de Gegants d'Inca",
  description: 'Jornada gegantera amb cercavila i ballada.',
  image: 'https://externa.example.org/cartell.jpg',
  itinerary: [
    { time: '09:30h', title: 'Concentració i plantada', location: 'Plaça de Santa Maria la Major' },
    { time: '11:00h', title: 'Cercavila', location: 'Carrer del Born' },
  ],
  type: 'trobada',
  start_date: '2027-01-10T09:30:00',
  end_date: '2027-01-10T14:00:00',
  attendance_deadline: '2027-01-05T23:59:00',
  location: 'Inca',
  address: 'Plaça de Santa Maria la Major',
  map_url: 'https://maps.google.com/?q=Inca',
  is_public: true,
  confirmed: false,
  user_attendance_status: 'pending',
  user_attendance: null,
  attendees_count: 15,
  carriers_count: 6,
  musicians_count: 0,
  attendees: [
    {
      id: 1,
      name: 'Miquel',
      surname: 'Pons Gomila',
      avatar: null,
      companions_count: 0,
      performance_role: 'Portadors',
    },
    {
      id: 2,
      name: 'Maria',
      surname: 'Genovard',
      avatar: '/storage/avatars/maria.webp',
      companions_count: 1,
      performance_role: 'Portadors',
    },
  ],
  created_at: null,
  updated_at: null,
  ...overrides,
});

describe('EventDetailView.vue', () => {
  it('renders poster image (external and internal), itinerary, and map link', () => {
    const externalWrapper = mount(EventDetailView, {
      props: { event: buildEvent() },
    });

    const img = externalWrapper.find('img.c-event-detail__poster');
    expect(img.exists()).toBe(true);
    expect(img.attributes('src')).toBe('https://externa.example.org/cartell.jpg');
    expect(externalWrapper.find('.c-event-detail__location-text strong').text()).toBe('Inca');
    expect(externalWrapper.find('.c-event-detail__location-text').text()).toBe('Inca, Plaça de Santa Maria la Major');
    expect(externalWrapper.find('[data-testid="event-map-link"]').attributes('href')).toBe(
      'https://maps.google.com/?q=Inca',
    );
    expect(externalWrapper.text()).toContain('Concentració i plantada');
    expect(externalWrapper.find('.c-event-detail__attendance-section').exists()).toBe(false);

    const internalWrapper = mount(EventDetailView, {
      props: { event: buildEvent({ image: '/storage/events/cartell.webp', map_url: null }) },
    });
    expect(internalWrapper.find('img.c-event-detail__poster').attributes('src')).toBe('/storage/events/cartell.webp');
    expect(internalWrapper.find('[data-testid="event-map-link"]').attributes('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Pla%C3%A7a%20de%20Santa%20Maria%20la%20Major%2C%20Inca',
    );
  });

  it('rejects non-http map_url schemes', () => {
    const wrapper = mount(EventDetailView, {
      props: { event: buildEvent({ map_url: 'javascript:alert(1)' }) },
    });

    expect(wrapper.find('[data-testid="event-map-link"]').exists()).toBe(false);
  });

  it('renders attendance section when showAttendance is true, toggles status, and expands full list', async () => {
    const attendees = Array.from({ length: 8 }, (_, idx) => ({
      id: idx + 1,
      name: `Membre ${idx + 1}`,
      surname: 'Colla',
      avatar: null,
      companions_count: idx === 1 ? 2 : 0,
      performance_role: 'Portadors',
    }));

    const event = buildEvent({ attendees });
    const wrapper = mount(EventDetailView, {
      props: { event, showAttendance: true, initialAttendeesLimit: 6 },
    });

    expect(wrapper.text()).toContain(sharedCa.events.pendingMessage);
    expect(wrapper.find('.c-event-detail__count-line strong').text()).toBe('15');
    expect(wrapper.find('.c-event-detail__count-line').text()).toBe(
      `${sharedCa.events.attendeesCount} 15 ${sharedCa.events.peopleLabel}`,
    );
    expect(wrapper.findAll('.c-event-detail__attendee')).toHaveLength(6);
    expect(wrapper.find('.c-event-detail__attendees').classes()).not.toContain('c-event-detail__attendees--expanded');
    expect(wrapper.find('[data-testid="toggle-full-attendees-btn"]').text()).toBe(sharedCa.events.fullList);

    await wrapper.find('[data-testid="toggle-full-attendees-btn"]').trigger('click');
    expect(wrapper.findAll('.c-event-detail__attendee')).toHaveLength(8);
    expect(wrapper.find('.c-event-detail__attendees').classes()).toContain('c-event-detail__attendees--expanded');
    expect(wrapper.find('[data-testid="toggle-full-attendees-btn"]').text()).toBe(sharedCa.events.showLessList);

    await wrapper.find('[data-testid="toggle-full-attendees-btn"]').trigger('click');
    expect(wrapper.findAll('.c-event-detail__attendee')).toHaveLength(6);
    expect(wrapper.find('.c-event-detail__attendees').classes()).not.toContain('c-event-detail__attendees--expanded');

    await wrapper.find('[data-testid="detail-attendance-toggle"]').trigger('click');
    expect(wrapper.find('.c-event-detail__status-text').exists()).toBe(false);
    expect(wrapper.find('[data-testid="attendance-confirm-btn"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="attendance-decline-btn"]').exists()).toBe(true);
    expect(wrapper.emitted('update-status')).toBeUndefined();

    await wrapper.find('[data-testid="attendance-confirm-btn"]').trigger('click');
    expect(wrapper.emitted('update-status')).toEqual([[event, 'confirmed']]);
    expect(wrapper.find('.c-event-detail__status-text').exists()).toBe(true);
  });

  it('displays confirmed with companions and declined attendance messages', async () => {
    const confirmedWrapper = mount(EventDetailView, {
      props: {
        event: buildEvent({
          confirmed: true,
          user_attendance_status: 'confirmed',
          user_attendance: {
            status: 'confirmed',
            companions_count: 2,
            performance_role: 'Portadors',
            lunch_attending: false,
            notes: null,
          },
        }),
        showAttendance: true,
      },
    });

    const statusText = confirmedWrapper.find('.c-event-detail__status-text').text();
    expect(statusText).toContain(sharedCa.events.confirmedMessage);
    expect(statusText).toContain(sharedCa.events.companionsMessage.replace('{count}', '2'));

    await confirmedWrapper.find('[data-testid="detail-attendance-toggle"]').trigger('click');
    expect(confirmedWrapper.emitted('update-status')?.[0]?.[1]).toBe('pending');

    const declinedWrapper = mount(EventDetailView, {
      props: {
        event: buildEvent({
          confirmed: false,
          user_attendance_status: 'declined',
        }),
        showAttendance: true,
      },
    });

    expect(declinedWrapper.find('.c-event-detail__status-text').text()).toBe(sharedCa.events.declinedMessage);
    await declinedWrapper.find('[data-testid="detail-attendance-toggle"]').trigger('click');
    expect(declinedWrapper.emitted('update-status')?.[0]?.[1]).toBe('pending');
  });

  it('copies formatted attendees list when copy button is clicked', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText: writeTextMock } });

    const wrapper = mount(EventDetailView, {
      props: { event: buildEvent(), showAttendance: true },
    });

    const attendeeNames = wrapper.findAll('.c-event-detail__attendee-name').map((node) => node.text().trim());
    expect(attendeeNames).toEqual(['Miquel Pons Gomila', 'Maria Genovard +1']);

    await wrapper.find('[data-testid="copy-attendees-btn"]').trigger('click');
    expect(writeTextMock).toHaveBeenCalledWith('Miquel Pons Gomila\nMaria Genovard +1');
    expect(wrapper.emitted('copy-attendees')).toEqual([['Miquel Pons Gomila\nMaria Genovard +1']]);
  });

  it('locks attendance toggle and shows notice for past events', async () => {
    const wrapper = mount(EventDetailView, {
      props: {
        event: buildEvent({
          start_date: '2020-01-10T09:30:00',
          end_date: '2020-01-10T14:00:00',
          attendance_deadline: null,
        }),
        showAttendance: true,
      },
    });

    const toggle = wrapper.find('[data-testid="detail-attendance-toggle"]');
    expect(toggle.attributes('disabled')).toBeDefined();
    expect(wrapper.find('[data-testid="past-event-attendance-notice"]').text()).toBe(
      sharedCa.events.pastEventAttendanceLocked,
    );

    await toggle.trigger('click');
    expect(wrapper.emitted('update-status')).toBeUndefined();
    expect(wrapper.find('[data-testid="attendance-confirm-btn"]').exists()).toBe(false);
  });
});
