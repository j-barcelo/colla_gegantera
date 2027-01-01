import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AppInput from '../../../../../src/forms/components/AppInput/AppInput.vue';

describe('AppInput.vue', () => {
  it('emits update:modelValue on typing', async () => {
    const wrapper = mount(AppInput, {
      props: {
        id: 'test-input',
        modelValue: '',
      },
    });

    const input = wrapper.find('input');
    await input.setValue('nou text');

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['nou text']);
  });

  it('displays external error message and marks input invalid', () => {
    const wrapper = mount(AppInput, {
      props: {
        id: 'test-error',
        error: 'Camp obligatori',
      },
    });

    expect(wrapper.text()).toContain('Camp obligatori');
    expect(wrapper.find('input').attributes('aria-invalid')).toBe('true');
  });

  it('executes validator and sets internal error on blur', async () => {
    const validator = (val: string) => (!val ? 'El valor és buit' : '');
    const wrapper = mount(AppInput, {
      props: {
        id: 'validator-test',
        validator,
      },
    });

    const input = wrapper.find('input');
    await input.trigger('blur');

    expect(wrapper.text()).toContain('El valor és buit');
    expect(wrapper.find('input').attributes('aria-invalid')).toBe('true');
  });

  it('toggles password visibility when type is password', async () => {
    const wrapper = mount(AppInput, {
      props: {
        id: 'pwd',
        type: 'password',
      },
    });

    const input = wrapper.find('input');
    expect(input.attributes('type')).toBe('password');

    const toggleBtn = wrapper.find('[data-testid="toggle-password-visibility"]');
    expect(toggleBtn.exists()).toBe(true);

    await toggleBtn.trigger('click');
    expect(wrapper.find('input').attributes('type')).toBe('text');

    await toggleBtn.trigger('click');
    expect(wrapper.find('input').attributes('type')).toBe('password');
  });

  it('supports outline variant, visible inner label, and multiline textarea', async () => {
    const wrapper = mount(AppInput, {
      props: {
        id: 'notes',
        type: 'textarea',
        variant: 'outline',
        showLabel: true,
        label: 'Descripció',
        rows: 4,
        modelValue: '',
      },
    });

    expect(wrapper.classes()).toContain('c-input--outline');
    expect(wrapper.classes()).toContain('c-input--labeled');
    expect(wrapper.classes()).toContain('c-input--multiline');
    expect(wrapper.find('label').classes()).toContain('c-input__label');
    expect(wrapper.find('label').text()).toBe('Descripció');

    const textarea = wrapper.find('textarea');
    expect(textarea.exists()).toBe(true);
    expect(textarea.attributes('rows')).toBe('4');

    await textarea.setValue('Detalls');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['Detalls']);
  });

  it('applies auto-width and placeholder modifiers for empty datetime-local inputs', async () => {
    const wrapper = mount(AppInput, { props: { id: 'start-date', type: 'datetime-local', modelValue: '' } });

    expect(wrapper.classes()).toContain('c-input--auto-width');
    expect(wrapper.find('input').classes()).toContain('c-input__control--placeholder');

    await wrapper.setProps({ modelValue: '2027-02-10T19:00' });
    expect(wrapper.find('input').classes()).not.toContain('c-input__control--placeholder');
  });

  it('renders decorative required indicator on visible label and sets aria-required', () => {
    const wrapper = mount(AppInput, { props: { id: 'event-title', showLabel: true, label: 'Títol', required: true } });

    const indicator = wrapper.find('.c-input__required');
    expect(indicator.exists()).toBe(true);
    expect(indicator.text()).toBe('*');
    expect(indicator.attributes('aria-hidden')).toBe('true');
    expect(wrapper.find('input').attributes('aria-required')).toBe('true');
  });
});
