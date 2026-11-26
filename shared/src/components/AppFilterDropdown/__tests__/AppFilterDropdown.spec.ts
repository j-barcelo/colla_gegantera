import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AppFilterDropdown from '../AppFilterDropdown.vue';

describe('AppFilterDropdown.vue', () => {
  const options = [
    { id: 'assaig', label: 'Assajos' },
    { id: 'trobada', label: 'Esdeveniments' },
    { id: 'all', label: 'Veure tot' },
  ];

  it('displays the active option label and toggles options menu on click', async () => {
    const wrapper = mount(AppFilterDropdown, {
      props: {
        modelValue: 'all',
        options,
      },
    });

    const trigger = wrapper.find('button[aria-haspopup="listbox"]');
    expect(trigger.text()).toBe('Veure tot');
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false);

    await trigger.trigger('click');
    expect(wrapper.find('[role="listbox"]').exists()).toBe(true);
    expect(wrapper.findAll('[role="option"]')).toHaveLength(3);
  });

  it('emits update:modelValue and closes menu when an option is selected', async () => {
    const wrapper = mount(AppFilterDropdown, {
      props: {
        modelValue: 'all',
        options,
      },
    });

    await wrapper.find('button[aria-haspopup="listbox"]').trigger('click');
    await wrapper.find('button[data-filter-id="assaig"]').trigger('click');

    expect(wrapper.emitted('update:modelValue')).toEqual([['assaig']]);
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
  });
});
