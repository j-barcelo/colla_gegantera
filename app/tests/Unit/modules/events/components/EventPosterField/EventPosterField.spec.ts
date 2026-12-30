import { pickSingleImage } from '@/core/services/imagePicker';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '@shared/modules/i18n/instance';
import EventPosterField from '@/modules/events/components/EventPosterField/EventPosterField.vue';

vi.mock('@/core/services/imagePicker', () => ({
  pickSingleImage: vi.fn(),
}));

describe('EventPosterField.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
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

  it('renders upload button and emits select-file via imagePicker', async () => {
    const file = new File(['img'], 'poster.webp', { type: 'image/webp' });
    vi.mocked(pickSingleImage).mockResolvedValueOnce(file);

    const wrapper = mountField({ id: 'poster-upload' });
    const uploadButton = wrapper.find('[data-testid="upload-poster-btn"]');
    expect(uploadButton.exists()).toBe(true);

    await uploadButton.trigger('click');
    await flushPromises();

    expect(pickSingleImage).toHaveBeenCalledWith('poster');
    expect(wrapper.emitted('select-file')).toEqual([[file]]);
  });

  it('renders preview actions and emits remove when previewUrl is provided', async () => {
    const wrapper = mountField({ previewUrl: 'blob:http://localhost/poster' });

    expect(wrapper.find('img').attributes('src')).toBe('blob:http://localhost/poster');
    expect(wrapper.text()).toContain(t('events.createModal.changePoster'));

    await wrapper.find('[data-testid="remove-poster-btn"]').trigger('click');
    expect(wrapper.emitted('remove')).toHaveLength(1);
  });
});
