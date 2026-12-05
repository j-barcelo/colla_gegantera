import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { i18n } from '../../../i18n';
import AdminUsersPage from '../AdminUsersPage.vue';

const navigateMock = vi.fn();
vi.mock('@ionic/vue', async () => {
  const actual = await vi.importActual('@ionic/vue');
  return {
    ...actual,
    useIonRouter: () => ({
      navigate: navigateMock,
    }),
    createGesture: () => ({
      enable: vi.fn(),
      destroy: vi.fn(),
    }),
  };
});

const brandingMock = ref({
  colla_name: 'Colla Gegantera',
  primary_color: '#00aae3',
  logo_url: null as string | null,
});
const updateBrandingMock = vi.fn().mockResolvedValue({
  colla_name: 'Colla Nova',
  primary_color: '#1d4ed8',
  logo_url: null,
});
const notifyMock = vi.fn();

vi.mock('@shared', async () => {
  const actual = await vi.importActual<typeof import('@shared')>('@shared');
  return {
    ...actual,
    useBranding: () => ({
      branding: brandingMock,
      isLoading: ref(false),
      updateBranding: updateBrandingMock,
    }),
    useNotification: () => ({
      notify: notifyMock,
    }),
  };
});

describe('AdminUsersPage.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    brandingMock.value = {
      colla_name: 'Colla Gegantera',
      primary_color: '#00aae3',
      logo_url: null,
    };
  });

  const mountAdminUsersPage = () =>
    mount(AdminUsersPage, {
      global: {
        plugins: [i18n],
        stubs: {
          'ion-page': { template: '<div><slot /></div>' },
          'ion-content': { template: '<main><slot /></main>' },
          'ion-icon': true,
          SafeAreaStrip: true,
          AdminUsersSection: {
            name: 'AdminUsersSection',
            template: '<div><button data-testid="back-btn" @click="$emit(\'back\')" /></div>',
          },
          EditBrandingModal: {
            name: 'EditBrandingModal',
            props: ['isOpen', 'branding'],
            template:
              '<div v-if="isOpen" data-testid="edit-branding-modal-stub"><button data-testid="confirm-save-branding" @click="$emit(\'save\', { colla_name: \'Colla Nova\', primary_color: \'#1d4ed8\', remove_logo: false })" /></div>',
          },
        },
      },
    });

  it('navigates back to home on back button click and renders AdminUsersSection', async () => {
    const wrapper = mountAdminUsersPage();

    expect(wrapper.findComponent({ name: 'AdminUsersSection' }).exists()).toBe(true);

    const backBtn = wrapper.find('[data-testid="back-btn"]');
    await backBtn.trigger('click');

    expect(navigateMock).toHaveBeenCalledWith('/tabs/home', 'back', 'pop', expect.anything());
  });

  it('renders settings section and updates branding from modal', async () => {
    const wrapper = mountAdminUsersPage();

    expect(wrapper.text()).toContain('Configuració');
    expect(wrapper.text()).toContain('Personalitzar aspecte');
    const row = wrapper.find('[data-testid="open-branding-modal-btn"]');
    expect(row.findAll('ion-icon-stub')).toHaveLength(0);
    expect(row.find('svg.c-admin-page__settings-chevron path').exists()).toBe(true);

    await wrapper.find('[data-testid="open-branding-modal-btn"]').trigger('click');
    expect(wrapper.find('[data-testid="edit-branding-modal-stub"]').exists()).toBe(true);

    await wrapper.find('[data-testid="confirm-save-branding"]').trigger('click');
    await flushPromises();

    expect(updateBrandingMock).toHaveBeenCalledWith({
      colla_name: 'Colla Nova',
      primary_color: '#1d4ed8',
      remove_logo: false,
    });
    expect(notifyMock).toHaveBeenCalled();
  });
});
