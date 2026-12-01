import type { EventItineraryItem } from '@shared';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import EventItineraryField from '../EventItineraryField.vue';

describe('EventItineraryField.vue', () => {
  const mountField = (modelValue: EventItineraryItem[] = [], disabled = false) =>
    mount(EventItineraryField, {
      props: {
        modelValue,
        idPrefix: 'test-itinerary',
        disabled,
      },
      global: {
        stubs: {
          'ion-icon': true,
        },
      },
    });

  it('adds rows, associates each input with a label id, and emits updated modelValue', async () => {
    const wrapper = mountField();

    await wrapper.find('[data-testid="add-itinerary-btn"]').trigger('click');
    const timeInput = wrapper.find('[data-testid="itinerary-time-input"]');
    const titleInput = wrapper.find('[data-testid="itinerary-title-input"]');
    const locationInput = wrapper.find('[data-testid="itinerary-location-input"]');

    const timeId = timeInput.attributes('id');
    const titleId = titleInput.attributes('id');
    const locationId = locationInput.attributes('id');

    expect(timeId).toBeTruthy();
    expect(wrapper.find(`label[for="${timeId}"]`).exists()).toBe(true);
    expect(wrapper.find(`label[for="${titleId}"]`).exists()).toBe(true);
    expect(wrapper.find(`label[for="${locationId}"]`).exists()).toBe(true);
    expect(timeInput.attributes('aria-required')).toBe('true');
    expect(titleInput.attributes('aria-required')).toBe('true');
    expect(locationInput.attributes('aria-required')).toBeUndefined();
    expect(wrapper.findAll('.c-event-itinerary-field__required')).toHaveLength(2);

    await timeInput.setValue('10:00h');
    await titleInput.setValue('Plantada');
    await locationInput.setValue('Plaça Major');

    const lastEmit = wrapper.emitted('update:modelValue')?.at(-1)?.[0];
    expect(lastEmit).toEqual([{ time: '10:00h', title: 'Plantada', location: 'Plaça Major' }]);
  });

  it('removes a specific row cleanly without losing remaining values', async () => {
    const wrapper = mountField([
      { time: '09:30h', title: 'Plantada', location: 'Centre' },
      { time: '11:00h', title: 'Cercavila', location: 'Carrers' },
    ]);

    await wrapper.findAll('[data-testid="remove-itinerary-btn"]')[0].trigger('click');

    expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toEqual([
      { time: '11:00h', title: 'Cercavila', location: 'Carrers' },
    ]);
    expect((wrapper.find('[data-testid="itinerary-title-input"]').element as HTMLInputElement).value).toBe('Cercavila');
  });
});
