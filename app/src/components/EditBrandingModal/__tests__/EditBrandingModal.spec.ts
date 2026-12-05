import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '../../../i18n';
import EditBrandingModal from '../EditBrandingModal.vue';

vi.mock('@/composables/useModalSystemBars', () => ({
  useModalSystemBars: vi.fn(),
}));

describe('EditBrandingModal.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mountModal = (overrides: Record<string, unknown> = {}) =>
    mount(EditBrandingModal, {
      props: {
        isOpen: true,
        branding: {
          colla_name: 'Colla Gegantera',
          primary_color: '#00aae3',
          logo_url: '/storage/branding/escut.png',
        },
        ...overrides,
      },
      global: {
        plugins: [i18n],
        stubs: {
          'ion-modal': { template: '<div v-if="isOpen"><slot /></div>', props: ['isOpen'] },
          'ion-content': { template: '<div><slot /></div>' },
          'ion-icon': true,
        },
      },
    });

  it('preloads branding fields and lets user pick a preset color and reset logo', async () => {
    const wrapper = mountModal();

    const nameInput = wrapper.find('#admin-colla-name');
    const colorInput = wrapper.find('#admin-primary-color');

    expect((nameInput.element as HTMLInputElement).value).toBe('Colla Gegantera');
    expect((colorInput.element as HTMLInputElement).value).toBe('#00aae3');

    await nameInput.setValue('Gegants del Nord');
    const greenPreset = wrapper.findAll('.c-edit-branding-modal__color-preset')[2];
    await greenPreset.trigger('click');
    await wrapper.find('[data-testid="reset-branding-logo-btn"]').trigger('click');
    expect(wrapper.find('[data-testid="cancel-branding-btn"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="save-branding-btn"]').exists()).toBe(true);
    await wrapper.find('form').trigger('submit.prevent');

    expect(wrapper.emitted('save')).toEqual([
      [
        {
          colla_name: 'Gegants del Nord',
          primary_color: '#008574',
          colla_logo: null,
          remove_logo: true,
        },
      ],
    ]);
  });

  it('blocks submission when primary_color is not a valid 6-digit hex color', async () => {
    const wrapper = mountModal();

    await wrapper.find('#admin-primary-color').setValue('invalid-hex');
    await wrapper.find('form').trigger('submit.prevent');

    expect(wrapper.emitted('save')).toBeUndefined();
    expect(wrapper.find('#admin-primary-color').attributes('aria-invalid')).toBe('true');
  });
});
