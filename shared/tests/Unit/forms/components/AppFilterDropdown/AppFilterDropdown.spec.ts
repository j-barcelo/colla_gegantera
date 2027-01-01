import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AppFilterDropdown from '../../../../../src/forms/components/AppFilterDropdown/AppFilterDropdown.vue';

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

    const trigger = wrapper.find('.c-filter-dropdown__trigger');
    expect(trigger.text()).toBe('Veure tot');
    expect(wrapper.find('.c-filter-dropdown__menu').exists()).toBe(false);

    await trigger.trigger('click');
    expect(wrapper.find('.c-filter-dropdown__menu').exists()).toBe(true);
    expect(wrapper.findAll('.c-filter-dropdown__option')).toHaveLength(3);
  });

  it('emits update:modelValue and closes menu when an option is selected', async () => {
    const wrapper = mount(AppFilterDropdown, {
      props: {
        modelValue: 'all',
        options,
      },
    });

    await wrapper.find('.c-filter-dropdown__trigger').trigger('click');
    await wrapper.find('button[data-filter-id="assaig"]').trigger('click');

    expect(wrapper.emitted('update:modelValue')).toEqual([['assaig']]);
    expect(wrapper.find('.c-filter-dropdown__menu').exists()).toBe(false);
  });

  it('applies dark modifier class when variant="dark"', () => {
    const wrapper = mount(AppFilterDropdown, {
      props: {
        modelValue: 'all',
        options,
        variant: 'dark',
      },
    });

    expect(wrapper.find('.c-filter-dropdown').classes()).toContain('c-filter-dropdown--dark');
  });
});
