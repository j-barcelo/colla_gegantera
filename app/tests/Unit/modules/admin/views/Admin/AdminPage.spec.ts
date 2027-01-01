import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { t } from '@shared/modules/i18n/instance';
import AdminPage from '@/modules/admin/views/Admin/AdminPage.vue';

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
const updateDefaultLocaleMock = vi.fn().mockResolvedValue('es');
const defaultLocaleMock = ref('ca');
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
    useLocales: () => ({
      availableLocales: ref([
        { code: 'ca', name: 'Català', version: 'v1' },
        { code: 'es', name: 'Español', version: 'v1' },
      ]),
      defaultLocale: defaultLocaleMock,
      isLoading: ref(false),
      updateDefaultLocale: updateDefaultLocaleMock,
    }),
    useNotification: () => ({
      notify: notifyMock,
    }),
  };
});

describe('AdminPage.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    brandingMock.value = {
      colla_name: 'Colla Gegantera',
      primary_color: '#00aae3',
      logo_url: null,
    };
  });

const openAddUserModalMock = vi.fn();

  const mountAdminPage = () =>
    mount(AdminPage, {
      global: {
        stubs: {
          'ion-page': { template: '<div><slot /></div>' },
          'ion-content': { template: '<main><slot /></main>' },
          'ion-icon': true,
          SafeAreaStrip: true,
          AdminUsersSection: {
            name: 'AdminUsersSection',
            template: '<div><button data-testid="back-btn" @click="$emit(\'back\')" /></div>',
            methods: {
              openAddUserModal: openAddUserModalMock,
            },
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
    const wrapper = mountAdminPage();

    expect(wrapper.findComponent({ name: 'AdminUsersSection' }).exists()).toBe(true);

    const backBtn = wrapper.find('[data-testid="back-btn"]');
    await backBtn.trigger('click');

    expect(navigateMock).toHaveBeenCalledWith('/tabs/home', 'back', 'pop', expect.anything());
  });

  it('renders settings section and updates branding from modal', async () => {
    const wrapper = mountAdminPage();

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

  it('updates colla default locale from inline select', async () => {
    const wrapper = mountAdminPage();

    const select = wrapper.findComponent({ name: 'SettingsSelectRow' });
    expect(select.exists()).toBe(true);

    select.vm.$emit('update:modelValue', 'es');
    await flushPromises();

    expect(updateDefaultLocaleMock).toHaveBeenCalledWith('es');
    expect(notifyMock).toHaveBeenCalled();
  });

  it('switches desktop tab state classes between users and settings panels', async () => {
    const wrapper = mountAdminPage();

    const usersTab = wrapper.find('[data-testid="admin-tab-users"]');
    const settingsTab = wrapper.find('[data-testid="admin-tab-settings"]');

    expect(usersTab.attributes('aria-current')).toBe('page');
    expect(settingsTab.text()).toBe(t('adminUsers.collaSettingsTab'));
    expect(wrapper.find('.c-admin-page__users-col').classes()).not.toContain('c-admin-page__panel--hidden-desktop');
    expect(wrapper.find('.c-admin-page__settings').classes()).toContain('c-admin-page__panel--hidden-desktop');

    const desktopAddBtn = wrapper.find('[data-testid="desktop-add-user-btn"]');
    expect(desktopAddBtn.exists()).toBe(true);
    await desktopAddBtn.trigger('click');
    expect(openAddUserModalMock).toHaveBeenCalledTimes(1);

    await settingsTab.trigger('click');

    expect(settingsTab.attributes('aria-current')).toBe('page');
    expect(wrapper.find('.c-admin-page__users-col').classes()).toContain('c-admin-page__panel--hidden-desktop');
    expect(wrapper.find('[data-testid="desktop-add-user-btn"]').exists()).toBe(false);
    expect(wrapper.find('.c-admin-page__settings').classes()).not.toContain('c-admin-page__panel--hidden-desktop');
  });
});
