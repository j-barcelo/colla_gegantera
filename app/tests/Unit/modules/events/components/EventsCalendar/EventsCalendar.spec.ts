import { t } from '@shared/modules/i18n/instance';
import EventsCalendar from '@/modules/events/components/EventsCalendar/EventsCalendar.vue';
import type { EventItem } from '@shared';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

const now = new Date();
const year = now.getFullYear();
const month = String(now.getMonth() + 1).padStart(2, '0');

const makeEvent = (id: number, day: string, hour: string, title: string, location = ''): EventItem =>
  ({
    id,
    title,
    start_date: `${year}-${month}-${day}T${hour}:00`,
    location,
  }) as EventItem;

const calendarStubs = {
  IonIcon: true,
};

describe('EventsCalendar.vue', () => {
  it('renders loading, error with retry, and empty month states', async () => {
    const loadingWrapper = mount(EventsCalendar, {
      props: { isLoading: true, items: [] },
      global: { stubs: calendarStubs },
    });
    expect(loadingWrapper.text()).toContain(t('events.loading'));

    const errorWrapper = mount(EventsCalendar, {
      props: { error: 'Error de xarxa', items: [] },
      global: { stubs: calendarStubs },
    });
    expect(errorWrapper.text()).toContain('Error de xarxa');
    await errorWrapper.find('button.c-btn').trigger('click');
    expect(errorWrapper.emitted('retry')).toHaveLength(1);

    const emptyWrapper = mount(EventsCalendar, {
      props: { items: [] },
      global: { stubs: calendarStubs },
    });
    expect(emptyWrapper.text()).toContain(t('events.calendar.emptyMonth'));
  });

  it('lists events sorted by start_date and emits select-event on click', async () => {
    const lateEvent = makeEvent(2, '15', '18:00', 'Cercavila tarda', 'Plaça Major');
    const earlyEvent = makeEvent(1, '15', '10:00', 'Plantada matí');

    const wrapper = mount(EventsCalendar, {
      props: { items: [lateEvent, earlyEvent] },
      global: { stubs: calendarStubs },
    });

    const items = wrapper.findAll('[data-testid="calendar-event-item"]');
    expect(items).toHaveLength(2);
    expect(items[0].text()).toContain('Plantada matí');
    expect(items[1].text()).toContain('Cercavila tarda');
    expect(items[1].text()).toContain('Plaça Major');

    await items[0].trigger('click');
    expect(wrapper.emitted('select-event')?.[0]).toEqual([earlyEvent]);
  });

  it('filters by selected day, clears day filter, and switches month via picker', async () => {
    const eventDay10 = makeEvent(1, '10', '11:00', 'Trobada dia 10');
    const eventDay20 = makeEvent(2, '20', '12:00', 'Trobada dia 20');

    const wrapper = mount(EventsCalendar, {
      props: { items: [eventDay10, eventDay20] },
      global: { stubs: calendarStubs },
    });

    const calendar = wrapper.findComponent({ name: 'AppCalendar' });

    // Select day 10 -> only day 10 event visible
    calendar.vm.$emit('update:modelValue', `${year}-${month}-10`);
    await wrapper.vm.$nextTick();

    expect(wrapper.findAll('[data-testid="calendar-event-item"]')).toHaveLength(1);
    expect(wrapper.find('[data-testid="clear-day-filter"]').exists()).toBe(true);

    // Select a day with no events -> emptyDay message
    calendar.vm.$emit('update:modelValue', `${year}-${month}-05`);
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain(t('events.calendar.emptyDay'));

    // Clear day filter -> both events visible again
    await wrapper.find('[data-testid="clear-day-filter"]').trigger('click');
    expect(wrapper.findAll('[data-testid="calendar-event-item"]')).toHaveLength(2);

    // Open month/year picker, change year, select January
    calendar.vm.$emit('header-click');
    await wrapper.vm.$nextTick();
    const picker = wrapper.find('[data-testid="month-year-picker"]');
    expect(picker.exists()).toBe(true);

    const yearBtns = picker.findAll('.c-events-calendar__picker-year-btn');
    await yearBtns[0].trigger('click');
    expect(picker.find('.c-events-calendar__picker-year').text()).toBe(String(year - 1));

    await yearBtns[1].trigger('click');
    await yearBtns[1].trigger('click');
    expect(picker.find('.c-events-calendar__picker-year').text()).toBe(String(year + 1));

    await picker.findAll('.c-events-calendar__picker-month')[0].trigger('click');
    expect(wrapper.find('[data-testid="month-year-picker"]').exists()).toBe(false);
    expect(wrapper.emitted('month-change')?.[0]).toEqual([`${year + 1}-01`]);
  });
});
