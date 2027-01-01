import EventCard from '@/modules/events/components/EventCard/EventCard.vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

describe('EventCard.vue', () => {
  const defaultProps = {
    title: "23ª TROBADA DE GEGANTS D'INCA",
    dayNumber: '10',
    monthName: 'NOVEMBRE',
    location: 'Inca',
    time: '09:30',
    confirmed: true,
    attendeesCount: 20,
    carriersCount: 9,
    musiciansCount: 4,
  };

  it('renders event information correctly', () => {
    const wrapper = mount(EventCard, {
      props: defaultProps,
    });

    expect(wrapper.text()).toContain("23ª TROBADA DE GEGANTS D'INCA");
    expect(wrapper.text()).toContain('10');
    expect(wrapper.text()).toContain('NOVEMBRE');
    expect(wrapper.text()).toContain('Inca');
    expect(wrapper.text()).toContain('09:30');
    expect(wrapper.text()).toContain('20');
    expect(wrapper.text()).toContain('9');
    expect(wrapper.text()).toContain('4');
  });

  it('displays confirmed accessible state when confirmed prop is true', () => {
    const wrapper = mount(EventCard, {
      props: defaultProps,
    });

    const statusBtn = wrapper.find('[data-testid="attendance-toggle-btn"]');
    expect(statusBtn.attributes('aria-pressed')).toBe('true');
  });

  it('displays pending state, toggles choosing class for responsive CSS, and emits chosen status', async () => {
    const wrapper = mount(EventCard, {
      props: {
        ...defaultProps,
        status: 'pending',
        confirmed: false,
      },
    });

    const statusBtn = wrapper.find('[data-testid="attendance-toggle-btn"]');
    expect(statusBtn.attributes('aria-pressed')).toBe('false');
    expect(wrapper.find('article').classes()).not.toContain('c-event-card--choosing');
    expect(wrapper.find('.c-event-card__date').exists()).toBe(true);

    await statusBtn.trigger('click');

    expect(wrapper.find('article').classes()).toContain('c-event-card--choosing');
    expect(wrapper.find('.c-event-card__date').exists()).toBe(true);
    expect(wrapper.find('[data-testid="attendance-confirm-btn"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="attendance-decline-btn"]').exists()).toBe(true);
    expect(wrapper.emitted('update-status')).toBeUndefined();

    await wrapper.find('[data-testid="attendance-decline-btn"]').trigger('click');

    expect(wrapper.emitted('update-status')).toEqual([['declined']]);
    expect(wrapper.find('article').classes()).not.toContain('c-event-card--choosing');
  });

  it('emits pending when clicking confirmed or declined card status button', async () => {
    const confirmedWrapper = mount(EventCard, { props: { ...defaultProps, status: 'confirmed' } });

    await confirmedWrapper.find('[data-testid="attendance-toggle-btn"]').trigger('click');
    expect(confirmedWrapper.emitted('update-status')).toEqual([['pending']]);

    const declinedWrapper = mount(EventCard, { props: { ...defaultProps, status: 'declined', confirmed: false } });

    await declinedWrapper.find('[data-testid="attendance-toggle-btn"]').trigger('click');
    expect(declinedWrapper.emitted('update-status')).toEqual([['pending']]);
  });

  it.each([
    { selector: '[data-testid="event-details-btn"]', event: 'click-details' },
    { selector: 'article', event: 'click' },
  ])('emits $event when clicking on $selector', async ({ selector, event }) => {
    const wrapper = mount(EventCard, {
      props: defaultProps,
    });

    await wrapper.find(selector).trigger('click');
    expect(wrapper.emitted(event)).toHaveLength(1);
  });
});
