import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '@/core/i18n';
import EditBrandingModal from '@/modules/admin/components/EditBrandingModal/EditBrandingModal.vue';

vi.mock('@/core/composables/useModalSystemBars', () => ({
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

  it('preloads branding fields and lets user pick a preset color', async () => {
    const wrapper = mountModal();

    const nameInput = wrapper.find('#admin-colla-name');
    const colorInput = wrapper.find('#admin-primary-color');

    expect((nameInput.element as HTMLInputElement).value).toBe('Colla Gegantera');
    expect((colorInput.element as HTMLInputElement).value).toBe('#00aae3');

    await nameInput.setValue('Gegants del Nord');
    const greenPreset = wrapper.findAll('.c-branding-form__color-preset')[2];
    await greenPreset.trigger('click');
    expect(wrapper.find('[data-testid="cancel-branding-btn"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="save-branding-btn"]').exists()).toBe(true);
    await wrapper.find('form').trigger('submit.prevent');

    expect(wrapper.emitted('save')).toEqual([
      [
        {
          colla_name: 'Gegants del Nord',
          primary_color: '#008574',
          colla_logo: null,
          remove_logo: false,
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

  it('accepts an SVG logo file and emits it on save', async () => {
    const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:svg-preview');
    const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    try {
      const wrapper = mountModal();
      const svgFile = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'logo.svg', {
        type: 'image/svg+xml',
      });
      const fileInput = wrapper.find('#admin-colla-logo');

      Object.defineProperty(fileInput.element, 'files', {
        value: [svgFile],
        configurable: true,
      });

      await fileInput.trigger('change');
      await wrapper.find('form').trigger('submit.prevent');

      expect(wrapper.emitted('save')).toEqual([
        [
          {
            colla_name: 'Colla Gegantera',
            primary_color: '#00aae3',
            colla_logo: svgFile,
            remove_logo: false,
          },
        ],
      ]);
    } finally {
      createObjectURLSpy.mockRestore();
      revokeObjectURLSpy.mockRestore();
    }
  });
});
