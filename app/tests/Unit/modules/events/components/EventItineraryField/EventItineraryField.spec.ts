import type { EventItineraryItem } from '@shared';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';
import EventItineraryField from '@/modules/events/components/EventItineraryField/EventItineraryField.vue';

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

    await timeInput.setValue('1000abc');
    await titleInput.setValue('Plantada');
    await locationInput.setValue('Plaça Major');

    expect((timeInput.element as HTMLInputElement).value).toBe('10:00');
    const lastEmit = wrapper.emitted('update:modelValue')?.at(-1)?.[0];
    expect(lastEmit).toEqual([{ time: '10:00', title: 'Plantada', location: 'Plaça Major' }]);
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

  it('preserves input DOM element and focus when bound to a reactive ref', async () => {
    const itinerary = ref<EventItineraryItem[]>([{ time: '', title: '', location: '' }]);
    const wrapper = mount(
      {
        components: { EventItineraryField },
        setup: () => ({ itinerary }),
        template: '<EventItineraryField v-model="itinerary" />',
      },
      {
        global: {
          stubs: {
            'ion-icon': true,
          },
        },
      },
    );

    const inputBefore = wrapper.find('[data-testid="itinerary-time-input"]').element;
    await wrapper.find('[data-testid="itinerary-time-input"]').setValue('09:30');
    const inputAfter = wrapper.find('[data-testid="itinerary-time-input"]').element;

    expect(inputAfter).toBe(inputBefore);
    expect(itinerary.value[0].time).toBe('09:30');
  });

  it('shows inline error messages when required fields are blurred empty', async () => {
    const wrapper = mountField([{ time: '', title: '', location: '' }]);

    const timeInput = wrapper.find('[data-testid="itinerary-time-input"]');
    const titleInput = wrapper.find('[data-testid="itinerary-title-input"]');

    await timeInput.trigger('blur');
    await titleInput.trigger('blur');

    expect(wrapper.find('.c-event-itinerary-field__card--error').exists()).toBe(true);
    expect(wrapper.findAll('.c-event-itinerary-field__error')).toHaveLength(2);
    expect(timeInput.attributes('aria-invalid')).toBe('true');
    expect(titleInput.attributes('aria-invalid')).toBe('true');
  });
});
