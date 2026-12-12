import type { RoleOption, User } from '@/modules/auth/types/auth';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { i18n } from '@/core/i18n';
import AdminUsersSection from '@/modules/admin/components/AdminUsersSection/AdminUsersSection.vue';

interface MockAlertButton {
  text?: string;
  role?: string;
  handler?: (data?: unknown) => unknown | Promise<unknown>;
}

const alertCreateMock = vi.fn();
vi.mock('@ionic/vue', async () => {
  const actual = await vi.importActual('@ionic/vue');
  return {
    ...actual,
    alertController: {
      create: (opts: unknown) => alertCreateMock(opts),
    },
  };
});

const usersMock = ref<User[]>([]);
const rolesMock = ref<RoleOption[]>([
  { name: 'Administració', slug: 'administracio', is_admin: true },
  { name: 'Portadors', slug: 'portadors', is_admin: false },
]);
const totalUsersMock = ref<number>(0);
const isLoadingMock = ref<boolean>(false);
const errorMock = ref<string | null>(null);
const fetchUsersMock = vi.fn().mockResolvedValue([]);
const fetchRolesMock = vi.fn().mockResolvedValue([]);
const addAllowedEmailMock = vi.fn().mockResolvedValue({});
const updateUserMock = vi.fn().mockResolvedValue({ id: 1, name: 'Admin', role: 'admin' });
const updateUserAvatarMock = vi
  .fn()
  .mockResolvedValue({ id: 1, name: 'Admin', role: 'admin', avatar: '/storage/avatars/updated.webp' });
const removeUserOrInvitationMock = vi.fn().mockResolvedValue({});
const notifyMock = vi.fn();
const optimizeAvatarMock = vi.fn();
const openAvatarPickerMock = vi.fn();

vi.mock('@/modules/admin/composables/useAdminUsers', () => ({
  useAdminUsers: () => ({
    users: usersMock,
    roles: rolesMock,
    totalUsers: totalUsersMock,
    isLoading: isLoadingMock,
    error: errorMock,
    fetchUsers: fetchUsersMock,
    fetchRoles: fetchRolesMock,
    addAllowedEmail: addAllowedEmailMock,
    updateUser: updateUserMock,
    updateUserAvatar: updateUserAvatarMock,
    removeUserOrInvitation: removeUserOrInvitationMock,
  }),
}));

vi.mock('@/modules/auth/composables/useAuth', () => ({
  useAuth: () => ({
    user: ref({ id: 1, name: 'Admin User', role: 'admin' }),
    syncCurrentUser: vi.fn(),
    fetchUser: vi.fn().mockResolvedValue({}),
  }),
}));

vi.mock('@shared', async () => {
  const actual = await vi.importActual('@shared');
  return {
    ...actual,
    optimizeAvatarToWebp: (file: File) => optimizeAvatarMock(file),
    useNotification: () => ({
      notify: notifyMock,
    }),
  };
});

describe('AdminUsersSection.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isLoadingMock.value = false;
    errorMock.value = null;
    optimizeAvatarMock.mockResolvedValue({
      file: new File(['fake-webp'], 'avatar.webp', { type: 'image/webp' }),
      previewUrl: 'blob:http://localhost/fake-webp',
    });
    usersMock.value = [
      { id: 1, name: 'Admin', surname: 'User', email: 'admin@colla.cat', role: 'admin', is_pending: false },
      { id: 2, name: 'Pending', surname: null, email: 'pending@colla.cat', role: 'member', is_pending: true },
    ];
    totalUsersMock.value = 2;
  });

  const mountSection = () =>
    mount(AdminUsersSection, {
      global: {
        stubs: {
          UserAvatar: {
            name: 'UserAvatar',
            template: '<div class="user-avatar-stub" />',
          },
          UserDetailModal: {
            name: 'UserDetailModal',
            template: '<div />',
            props: ['isOpen', 'user', 'isSavingAvatar', 'avatarError'],
            emits: ['close', 'edit-details', 'edit-roles', 'select-avatar', 'remove'],
            methods: {
              openAvatarPicker: openAvatarPickerMock,
            },
          },
          EditUserModal: {
            name: 'EditUserModal',
            template: '<div />',
            props: ['isOpen', 'user', 'isSaving', 'errorMessage'],
            emits: ['close', 'save', 'update:isOpen'],
          },
          AvatarPreviewModal: {
            name: 'AvatarPreviewModal',
            template: '<div />',
            props: ['isOpen', 'previewUrl', 'altText', 'isLoading', 'errorMessage'],
            emits: ['close', 'change-file', 'confirm', 'update:isOpen'],
          },
          IonSpinner: {
            name: 'IonSpinner',
            template: '<div role="status" />',
          },
          IonButton: {
            name: 'IonButton',
            template: '<button><slot /></button>',
          },
          IonIcon: true,
        },
      },
    });

  it('renders users list and counter', () => {
    const wrapper = mountSection();

    expect(wrapper.find('h2').exists()).toBe(true);
    expect(wrapper.find('.c-admin-users-section__count-value').text()).toBe('2');
    const items = wrapper.findAll('li');
    expect(items).toHaveLength(2);
    expect(wrapper.text()).toContain('Admin');
  });

  it('renders loading state when isLoading is true', () => {
    isLoadingMock.value = true;
    const wrapper = mountSection();

    expect(wrapper.findComponent({ name: 'IonSpinner' }).exists()).toBe(true);
  });

  it('renders error state and retries on button click', async () => {
    errorMock.value = 'Failed to load';
    const wrapper = mountSection();

    expect(wrapper.text()).toContain('Failed to load');
    const retryBtn = wrapper.findAllComponents({ name: 'IonButton' }).find((b) => b.text().includes('Reintentar'));
    expect(retryBtn).toBeDefined();
    await retryBtn!.trigger('click');
    expect(fetchUsersMock).toHaveBeenCalled();
  });

  it('renders empty message when no users exist', () => {
    usersMock.value = [];
    const wrapper = mountSection();

    expect(wrapper.find('.c-admin-users-section__empty').exists()).toBe(true);
  });

  it('opens and closes user detail modal', async () => {
    const wrapper = mountSection();
    const firstUserBtn = wrapper.find('[data-testid="user-item-btn"]');
    await firstUserBtn.trigger('click');

    expect(wrapper.emitted('modal-open')).toBeTruthy();
    const detailModal = wrapper.findComponent({ name: 'UserDetailModal' });
    expect(detailModal.props('isOpen')).toBe(true);
    expect(detailModal.props('user')).toEqual(usersMock.value[0]);

    // Close modal via component emit
    await detailModal.vm.$emit('close');
    expect(detailModal.props('isOpen')).toBe(false);
  });

  it('handles add new user alert modal flow', async () => {
    const presentMock = vi.fn();
    alertCreateMock.mockResolvedValue({ present: presentMock });

    const wrapper = mountSection();
    const addBtn = wrapper.find('[data-testid="add-user-btn"]');
    expect(addBtn.exists()).toBe(true);
    await addBtn.trigger('click');

    expect(alertCreateMock).toHaveBeenCalled();
    expect(presentMock).toHaveBeenCalled();

    // Call alert handler
    const alertConfig = alertCreateMock.mock.calls[0][0];
    const enableButton = alertConfig.buttons.find((b: MockAlertButton) => b.text === 'Habilitar');
    const result = await enableButton.handler({ email: 'new@colla.cat' });

    expect(addAllowedEmailMock).toHaveBeenCalledWith('new@colla.cat');
    expect(result).toBe(true);
  });

  it('handles edit details and save user flow', async () => {
    const wrapper = mountSection();
    const firstUserBtn = wrapper.find('[data-testid="user-item-btn"]');
    await firstUserBtn.trigger('click');

    const detailModal = wrapper.findComponent({ name: 'UserDetailModal' });
    await detailModal.vm.$emit('edit-details');

    const editModal = wrapper.findComponent({ name: 'EditUserModal' });
    expect(editModal.props('isOpen')).toBe(true);

    await editModal.vm.$emit('save', { name: 'Admin', surname: 'Updated' });
    await flushPromises();

    expect(updateUserMock).toHaveBeenCalled();
    expect(notifyMock).toHaveBeenCalled();
  });

  it('handles edit roles and protects self admin role', async () => {
    const presentMock = vi.fn();
    alertCreateMock.mockResolvedValue({ present: presentMock });

    const wrapper = mountSection();
    const firstUserBtn = wrapper.find('[data-testid="user-item-btn"]');
    await firstUserBtn.trigger('click');

    const detailModal = wrapper.findComponent({ name: 'UserDetailModal' });
    await detailModal.vm.$emit('edit-roles');

    expect(alertCreateMock).toHaveBeenCalled();
    const alertConfig = alertCreateMock.mock.calls[0][0];
    const saveBtn = alertConfig.buttons.find((b: MockAlertButton) => b.role !== 'cancel');

    // Attempt to remove admin role from self
    await saveBtn.handler(['Portadors']);
    expect(updateUserMock).not.toHaveBeenCalled();
    expect(notifyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        variant: 'danger',
      }),
    );

    // Save with admin role
    await saveBtn.handler(['Administració', 'Portadors']);
    await flushPromises();
    expect(updateUserMock).toHaveBeenCalled();
  });

  it('handles remove user and prevents self deletion', async () => {
    const presentMock = vi.fn();
    alertCreateMock.mockResolvedValue({ present: presentMock });

    const wrapper = mountSection();
    const detailModal = wrapper.findComponent({ name: 'UserDetailModal' });

    // Try deleting self (id 1)
    await detailModal.vm.$emit('remove', usersMock.value[0]);
    expect(alertCreateMock).not.toHaveBeenCalled();
    expect(notifyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        variant: 'danger',
      }),
    );

    // Delete pending user (id 2)
    await detailModal.vm.$emit('remove', usersMock.value[1]);
    expect(alertCreateMock).toHaveBeenCalled();

    const alertConfig = alertCreateMock.mock.calls[0][0];
    const deleteBtn = alertConfig.buttons.find((b: MockAlertButton) => b.text === 'Eliminar');
    await deleteBtn.handler();
    await flushPromises();

    expect(removeUserOrInvitationMock).toHaveBeenCalledWith(2);
    expect(notifyMock).toHaveBeenCalled();
  });

  it('filters users by role and by pending status using the filter dropdown', async () => {
    usersMock.value = [
      {
        id: 1,
        name: 'Admin',
        surname: 'User',
        email: 'admin@colla.cat',
        role: 'admin',
        roles: ['Administració'],
        is_pending: false,
      },
      {
        id: 2,
        name: 'Marta',
        surname: 'Serra',
        email: 'marta@colla.cat',
        role: 'member',
        roles: ['Portadors'],
        is_pending: false,
      },
      {
        id: 3,
        name: 'Pending',
        surname: null,
        email: 'pending@colla.cat',
        role: 'member',
        roles: ['Portadors'],
        is_pending: true,
      },
    ];

    const wrapper = mountSection();
    const filterTrigger = wrapper.find('.c-filter-dropdown__trigger');

    expect(filterTrigger.text()).toBe(i18n.global.t('adminUsers.filterAll'));
    expect(wrapper.findAll('.c-admin-users-section__item')).toHaveLength(3);

    await filterTrigger.trigger('click');
    await wrapper.find('button[data-filter-id="Portadors"]').trigger('click');

    expect(filterTrigger.text()).toBe('Portadors');
    expect(wrapper.find('.c-admin-users-section__count-value').text()).toBe('1');
    expect(wrapper.findAll('.c-admin-users-section__item')).toHaveLength(1);
    expect(wrapper.text()).toContain('Marta');
    expect(wrapper.text()).not.toContain('pending@colla.cat');

    await filterTrigger.trigger('click');
    await wrapper.find('button[data-filter-id="pending"]').trigger('click');

    expect(filterTrigger.text()).toBe(i18n.global.t('domain.attendance.tentative'));
    expect(wrapper.find('.c-admin-users-section__count-value').text()).toBe('1');
    expect(wrapper.findAll('.c-admin-users-section__item')).toHaveLength(1);
    expect(wrapper.text()).toContain('pending@colla.cat');

    await filterTrigger.trigger('click');
    await wrapper.find('button[data-filter-id="all"]').trigger('click');

    expect(filterTrigger.text()).toBe(i18n.global.t('adminUsers.filterAll'));
    expect(wrapper.find('.c-admin-users-section__count-value').text()).toBe('3');
    expect(wrapper.findAll('.c-admin-users-section__item')).toHaveLength(3);
  });

  it('emits back event when back button is clicked', async () => {
    const wrapper = mountSection();
    const backBtn = wrapper.find('[data-testid="back-btn"]');
    expect(backBtn.exists()).toBe(true);
    await backBtn.trigger('click');
    expect(wrapper.emitted('back')).toBeTruthy();
  });

  it('limits initial users and enables scrollable expanded list after clicking full list', async () => {
    usersMock.value = Array.from({ length: 8 }, (_, idx) => ({
      id: idx + 1,
      name: `Membre ${idx + 1}`,
      surname: 'Colla',
      email: `membre${idx + 1}@colla.cat`,
      role: 'member',
      roles: ['Portadors'],
      is_pending: false,
    }));

    const wrapper = mountSection();
    const list = wrapper.find('.c-admin-users-section__list');
    const toggleBtn = wrapper.find('[data-testid="toggle-full-users-btn"]');

    expect(wrapper.findAll('.c-admin-users-section__item')).toHaveLength(6);
    expect(list.classes()).not.toContain('c-admin-users-section__list--expanded');
    expect(toggleBtn.exists()).toBe(true);
    expect(toggleBtn.text()).toBe(i18n.global.t('adminUsers.fullList'));

    await toggleBtn.trigger('click');

    expect(wrapper.findAll('.c-admin-users-section__item')).toHaveLength(8);
    expect(wrapper.find('.c-admin-users-section__list').classes()).toContain('c-admin-users-section__list--expanded');
    expect(toggleBtn.text()).toBe(i18n.global.t('adminUsers.showLessList'));

    await toggleBtn.trigger('click');

    expect(wrapper.findAll('.c-admin-users-section__item')).toHaveLength(6);
    expect(wrapper.find('.c-admin-users-section__list').classes()).not.toContain(
      'c-admin-users-section__list--expanded',
    );
    expect(toggleBtn.text()).toBe(i18n.global.t('adminUsers.fullList'));
  });

  it('handles editing user avatar via UserDetailModal and AvatarPreviewModal', async () => {
    const wrapper = mountSection();
    await wrapper.find('[data-testid="user-item-btn"]').trigger('click');

    const detailModal = wrapper.findComponent({ name: 'UserDetailModal' });
    const rawFile = new File(['img'], 'photo.png', { type: 'image/png' });
    await detailModal.vm.$emit('select-avatar', rawFile);
    await flushPromises();

    const previewModal = wrapper.findComponent({ name: 'AvatarPreviewModal' });
    expect(previewModal.props('isOpen')).toBe(true);
    expect(previewModal.props('previewUrl')).toBe('blob:http://localhost/fake-webp');

    await previewModal.vm.$emit('change-file');
    expect(openAvatarPickerMock).toHaveBeenCalled();

    await previewModal.vm.$emit('confirm');
    await flushPromises();

    expect(updateUserAvatarMock).toHaveBeenCalledWith(1, expect.any(File));
    expect(previewModal.props('isOpen')).toBe(false);
    expect(notifyMock).toHaveBeenCalledWith(expect.objectContaining({ variant: 'primary' }));
  });
});
