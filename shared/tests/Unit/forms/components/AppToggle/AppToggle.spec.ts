import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AppToggle from '../../../../../src/forms/components/AppToggle/AppToggle.vue';

describe('AppToggle', () => {
  it('renders accessible switch with label and emits update:modelValue on change', async () => {
    const wrapper = mount(AppToggle, {
      props: {
        id: 'test-toggle',
        label: 'Activar opció',
        modelValue: false,
      },
    });

    const input = wrapper.find('input[type="checkbox"]');
    expect(input.attributes('role')).toBe('switch');
    expect(input.attributes('aria-checked')).toBe('false');
    expect(wrapper.text()).toContain('Activar opció');

    await input.setValue(true);
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([true]);
  });

  it('respects disabled state', () => {
    const wrapper = mount(AppToggle, {
      props: {
        id: 'disabled-toggle',
        label: 'Bloquejat',
        modelValue: true,
        disabled: true,
      },
    });

    expect(wrapper.classes()).toContain('c-app-toggle--disabled');
    expect((wrapper.find('input').element as HTMLInputElement).disabled).toBe(true);
  });
});
