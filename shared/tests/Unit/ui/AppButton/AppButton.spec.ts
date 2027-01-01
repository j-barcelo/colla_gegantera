import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AppButton from '../../../../src/ui/AppButton/AppButton.vue';

describe('AppButton.vue', () => {
  it('renders default button with slot text', () => {
    const wrapper = mount(AppButton, {
      slots: {
        default: 'Entrar',
      },
    });

    expect(wrapper.text()).toBe('Entrar');
    expect(wrapper.attributes('type')).toBe('button');
    expect(wrapper.attributes('disabled')).toBeUndefined();
  });

  it('emits click event on user interaction', async () => {
    const wrapper = mount(AppButton);

    await wrapper.trigger('click');

    expect(wrapper.emitted('click')).toHaveLength(1);
  });

  it('sets disabled attribute and does not emit click when disabled', async () => {
    const wrapper = mount(AppButton, {
      props: {
        disabled: true,
      },
    });

    expect(wrapper.attributes('disabled')).toBeDefined();
    await wrapper.trigger('click');
    expect(wrapper.emitted('click')).toBeUndefined();
  });

  it('renders an anchor element when href prop is provided', () => {
    const wrapper = mount(AppButton, {
      props: {
        href: 'https://maps.google.com/?q=Inca',
        variant: 'outline-dark',
      },
      slots: {
        default: 'Veure mapa',
      },
    });

    expect(wrapper.element.tagName).toBe('A');
    expect(wrapper.attributes('href')).toBe('https://maps.google.com/?q=Inca');
    expect(wrapper.classes()).toContain('c-btn--outline-dark');
  });
});
