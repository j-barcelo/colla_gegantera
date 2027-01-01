import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import AppFileInput from '../../../../../src/forms/components/AppFileInput/AppFileInput.vue';

describe('AppFileInput.vue', () => {
  it('renders a visually hidden label associated with the file input and triggers file dialog on button click', async () => {
    const wrapper = mount(AppFileInput, {
      props: {
        id: 'colla-logo',
        name: 'colla_logo',
        label: 'Logotip de la colla',
        buttonLabel: 'CANVIAR LOGOTIP',
        accept: 'image/png,image/jpeg',
      },
    });

    const label = wrapper.find('label[for="colla-logo"]');
    const input = wrapper.find('input#colla-logo');
    const button = wrapper.find('button');

    expect(label.exists()).toBe(true);
    expect(label.text()).toBe('Logotip de la colla');
    expect(input.attributes('type')).toBe('file');
    expect(input.attributes('name')).toBe('colla_logo');
    expect(input.attributes('accept')).toBe('image/png,image/jpeg');
    expect(button.text()).toBe('CANVIAR LOGOTIP');

    const clickSpy = vi.spyOn(input.element as HTMLInputElement, 'click');
    await button.trigger('click');
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('emits selected files on change and exposes clear()', async () => {
    const wrapper = mount(AppFileInput, {
      props: {
        id: 'colla-logo',
        label: 'Logotip de la colla',
        buttonLabel: 'CANVIAR LOGOTIP',
      },
    });

    const file = new File(['logo'], 'logo.png', { type: 'image/png' });
    const input = wrapper.find('input#colla-logo');
    Object.defineProperty(input.element, 'files', {
      value: [file],
      configurable: true,
    });

    await input.trigger('change');
    expect(wrapper.emitted('change')).toEqual([[[file]]]);

    expect(() => wrapper.vm.clear()).not.toThrow();
  });
});
