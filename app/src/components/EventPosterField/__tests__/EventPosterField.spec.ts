import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { i18n } from '../../../i18n';
import EventPosterField from '../EventPosterField.vue';

describe('EventPosterField.vue', () => {
  const mountField = (props: { id?: string; label?: string; previewUrl?: string; disabled?: boolean } = {}) =>
    mount(EventPosterField, {
      props: {
        label: 'Cartell de portada',
        ...props,
      },
      global: {
        stubs: {
          'ion-icon': true,
          AppButton: {
            props: ['type', 'disabled', 'variant'],
            template: '<button :type="type || \'button\'" :disabled="disabled"><slot /></button>',
          },
        },
      },
    });

  it('associates label with file input id and emits select-file on change', async () => {
    const wrapper = mountField({ id: 'poster-upload' });
    const label = wrapper.find('label');
    const input = wrapper.find('[data-testid="create-event-poster-input"]');

    expect(label.attributes('for')).toBe('poster-upload');
    expect(input.attributes('id')).toBe('poster-upload');
    expect(wrapper.find('[data-testid="upload-poster-btn"]').exists()).toBe(true);

    const file = new File(['img'], 'poster.webp', { type: 'image/webp' });
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
    await input.trigger('change');

    expect(wrapper.emitted('select-file')).toEqual([[file]]);
  });

  it('renders preview actions and emits remove when previewUrl is provided', async () => {
    const wrapper = mountField({ previewUrl: 'blob:http://localhost/poster' });

    expect(wrapper.find('img').attributes('src')).toBe('blob:http://localhost/poster');
    expect(wrapper.text()).toContain(i18n.global.t('events.createModal.changePoster'));

    await wrapper.find('[data-testid="remove-poster-btn"]').trigger('click');
    expect(wrapper.emitted('remove')).toHaveLength(1);
  });
});
