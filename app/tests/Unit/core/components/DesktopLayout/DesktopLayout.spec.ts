import DesktopLayout from '@/core/components/DesktopLayout/DesktopLayout.vue';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';

const currentRoute = reactive({
  path: '/tabs/home',
  meta: {} as Record<string, unknown>,
});
const pushMock = vi.fn().mockResolvedValue(undefined);
const replaceMock = vi.fn().mockResolvedValue(undefined);

vi.mock('vue-router', () => ({
  useRoute: () => currentRoute,
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
  }),
}));

const userMock = ref<{ name: string; surname?: string; username?: string; email: string; avatar?: string } | null>({
  name: 'Anna',
  surname: 'Puig',
  username: 'anna',
  email: 'anna@example.com',
  avatar: 'https://example.com/avatar.jpg',
});
const tokenMock = ref<string | null>('test-token');
const isAdminMock = ref(false);
const logoutMock = vi.fn().mockResolvedValue(undefined);

vi.mock('@/modules/auth/composables/useAuth', () => ({
  useAuth: () => ({
    user: userMock,
    token: tokenMock,
    isAdmin: isAdminMock,
    logout: logoutMock,
  }),
}));

vi.mock('@shared', async () => {
  const actual = await vi.importActual<typeof import('@shared')>('@shared');
  return {
    ...actual,
    useBranding: () => ({
      branding: ref({
        colla_name: 'Geganters de Prova',
        primary_color: '#0077c9',
        logo_url: null,
      }),
    }),
  };
});

describe('DesktopLayout.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    currentRoute.path = '/tabs/home';
    currentRoute.meta = {};
    tokenMock.value = 'test-token';
    isAdminMock.value = false;
  });

  const mountLayout = () =>
    mount(DesktopLayout, {
      slots: {
        default: '<div class="outlet-slot">Page Content</div>',
      },
      global: {
        stubs: {
          'ion-icon': true,
          UserAvatar: true,
        },
      },
    });

  it('hides desktop sidebar and topbar on guest routes', () => {
    currentRoute.path = '/login';
    currentRoute.meta = { guestOnly: true };

    const wrapper = mountLayout();

    expect(wrapper.find('.c-desktop-layout__sidebar').exists()).toBe(false);
    expect(wrapper.find('.c-desktop-layout__topbar').exists()).toBe(false);
    expect(wrapper.find('.outlet-slot').exists()).toBe(true);
  });

  it('renders sidebar without brand header, avatar-only topbar trigger, and admin link only for admins', async () => {
    const wrapper = mountLayout();

    expect(wrapper.find('.c-desktop-layout__brand').exists()).toBe(false);
    expect(wrapper.find('[data-testid="desktop-topbar-brand"] .c-desktop-layout__logo').exists()).toBe(true);
    expect(wrapper.find('[data-testid="desktop-nav-home"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="desktop-nav-gallery"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="desktop-nav-admin"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="desktop-topbar-user-trigger"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="desktop-topbar-user-menu"]').exists()).toBe(false);

    isAdminMock.value = true;
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[data-testid="desktop-nav-admin"]').exists()).toBe(true);

    await wrapper.find('[data-testid="desktop-nav-admin"]').trigger('click');
    expect(pushMock).toHaveBeenCalledWith('/admin');
  });

  it('opens user dropdown with details, profile link, and logout action', async () => {
    isAdminMock.value = true;
    const wrapper = mountLayout();

    await wrapper.find('[data-testid="desktop-topbar-user-trigger"]').trigger('click');

    const menu = wrapper.find('[data-testid="desktop-topbar-user-menu"]');
    expect(menu.exists()).toBe(true);
    expect(menu.text()).toContain('Anna Puig');
    expect(menu.text()).toContain('anna@example.com');

    await wrapper.find('[data-testid="desktop-topbar-profile"]').trigger('click');
    expect(pushMock).toHaveBeenCalledWith('/tabs/profile');
    expect(wrapper.find('[data-testid="desktop-topbar-user-menu"]').exists()).toBe(false);

    await wrapper.find('[data-testid="desktop-topbar-user-trigger"]').trigger('click');
    await wrapper.find('[data-testid="desktop-topbar-logout"]').trigger('click');
    expect(logoutMock).toHaveBeenCalled();
    expect(replaceMock).toHaveBeenCalledWith('/login');
  });

  it('collapses and expands the sidebar and persists state', async () => {
    const wrapper = mountLayout();
    const sidebar = wrapper.find('.c-desktop-layout__sidebar');
    const toggle = wrapper.find('[data-testid="desktop-sidebar-toggle"]');

    expect(sidebar.classes()).not.toContain('c-desktop-layout__sidebar--collapsed');
    expect(toggle.attributes('aria-expanded')).toBe('true');
    expect(wrapper.findAll('.c-desktop-layout__nav-label').length).toBeGreaterThan(0);

    await toggle.trigger('click');

    expect(sidebar.classes()).toContain('c-desktop-layout__sidebar--collapsed');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    expect(wrapper.findAll('.c-desktop-layout__nav-label')).toHaveLength(0);
    expect(localStorage.getItem('app_sidebar_collapsed')).toBe('true');

    await toggle.trigger('click');

    expect(sidebar.classes()).not.toContain('c-desktop-layout__sidebar--collapsed');
    expect(localStorage.getItem('app_sidebar_collapsed')).toBe('false');
  });

  it('applies dark sidebar modifier on gallery route', () => {
    currentRoute.path = '/tabs/gallery';
    const wrapper = mountLayout();

    expect(wrapper.find('.c-desktop-layout__sidebar--dark').exists()).toBe(true);
  });
});
