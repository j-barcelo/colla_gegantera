import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AppCalendar from '../../../../src/ui/AppCalendar/AppCalendar.vue';

describe('AppCalendar.vue', () => {
  it('renders month header, marks event dates with dots, and highlights selected day', () => {
    const wrapper = mount(AppCalendar, {
      props: {
        modelValue: '2024-11-04',
        eventDates: ['2024-11-10', '2024-11-16', '2024-11-23'],
        locale: 'ca-ES',
      },
    });

    expect(wrapper.find('.c-calendar__year').text()).toBe('2024');
    expect(wrapper.findAll('.c-calendar__weekday')).toHaveLength(7);
    expect(wrapper.find('button[data-date="2024-11-04"]').classes()).toContain('c-calendar__day--selected');
    expect(wrapper.find('button[data-date="2024-11-10"]').classes()).toContain('c-calendar__day--has-events');
    expect(wrapper.find('button[data-date="2024-11-10"] .c-calendar__dot').exists()).toBe(true);
    expect(wrapper.find('button[data-date="2024-11-11"] .c-calendar__dot').exists()).toBe(false);
  });

  it('toggles selected day off when clicked again and navigates months with arrows', async () => {
    const wrapper = mount(AppCalendar, {
      props: {
        modelValue: '2024-11-04',
        locale: 'ca-ES',
      },
    });

    await wrapper.find('button[data-date="2024-11-04"]').trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['']);

    await wrapper.find('button[data-date="2024-11-16"]').trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[1]).toEqual(['2024-11-16']);

    await wrapper.find('[data-testid="calendar-next-month"]').trigger('click');
    expect(wrapper.find('button[data-date="2024-12-15"]').exists()).toBe(true);
    expect(wrapper.emitted('update:monthKey')?.at(-1)).toEqual(['2024-12']);

    await wrapper.find('[data-testid="calendar-prev-month"]').trigger('click');
    await wrapper.find('[data-testid="calendar-prev-month"]').trigger('click');
    expect(wrapper.find('button[data-date="2024-10-15"]').exists()).toBe(true);
  });

  it('emits header-click when clicking the month/year title button', async () => {
    const wrapper = mount(AppCalendar, {
      props: {
        monthKey: '2024-11',
        locale: 'ca-ES',
      },
    });

    await wrapper.find('[data-testid="calendar-month-picker-toggle"]').trigger('click');
    expect(wrapper.emitted('header-click')).toHaveLength(1);
  });
});
