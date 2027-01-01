import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AppCheckbox from '../../../../../src/forms/components/AppCheckbox/AppCheckbox.vue';

describe('AppCheckbox', () => {
  it('renders checkbox with label and emits update:modelValue on change', async () => {
    const wrapper = mount(AppCheckbox, {
      props: {
        id: 'test-checkbox',
        label: 'Seleccionar totes',
        modelValue: false,
      },
    });

    const input = wrapper.find('input[type="checkbox"]');
    expect(wrapper.text()).toContain('Seleccionar totes');
    expect(wrapper.find('.c-app-checkbox__icon').exists()).toBe(false);

    await input.setValue(true);
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([true]);
  });

  it('renders checked and indeterminate states and supports light variant', () => {
    const wrapper = mount(AppCheckbox, {
      props: {
        modelValue: false,
        indeterminate: true,
        variant: 'light',
      },
    });

    expect(wrapper.classes()).toContain('c-app-checkbox--light');
    expect(wrapper.find('.c-app-checkbox__box').classes()).toContain('c-app-checkbox__box--checked');
    expect(wrapper.find('.c-app-checkbox__icon').exists()).toBe(true);
  });
});
