import { useBranding, useNotification } from '@shared';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from '@/modules/auth/views/Login/LoginPage.vue';

const pushMock = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

describe('LoginPage.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useBranding().resetBranding();
    useNotification().clearNotifications();
  });

  const mountLoginPage = () =>
    mount(LoginPage, {
      global: {
        stubs: {
          'ion-page': { template: '<div><slot /></div>' },
          'ion-content': { template: '<div><slot /></div>' },
          'ion-icon': true,
          'router-link': true,
        },
      },
    });

  it('renders login form elements properly', () => {
    const wrapper = mountLoginPage();

    expect(wrapper.find('h1').exists()).toBe(true);
    expect(wrapper.find('#login-email').exists()).toBe(true);
    expect(wrapper.find('#login-password').exists()).toBe(true);
    expect(wrapper.find('button[type="submit"]').exists()).toBe(true);
  });

  it('prevents submission when fields are empty', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mountLoginPage();
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
    expect(wrapper.find('#login-email').attributes('aria-invalid')).toBe('true');
  });

  it('successfully logs in and navigates to home page', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        token: 'token-test',
        user: { id: 1, name: 'Joan', email: 'joan@colla.cat' },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mountLoginPage();

    await wrapper.find('#login-email').setValue('joan@colla.cat');
    await wrapper.find('#login-password').setValue('Password123!');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalled();
    expect(pushMock).toHaveBeenCalledWith('/tabs/home');
  });

  it('shows danger toast on invalid credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        message: 'Les credencials són incorrectes.',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mountLoginPage();

    await wrapper.find('#login-email').setValue('joan@colla.cat');
    await wrapper.find('#login-password').setValue('WrongPassword!');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    const { notifications } = useNotification();
    expect(wrapper.findComponent({ name: 'AppAlert' }).exists()).toBe(false);
    expect(notifications.value).toHaveLength(1);
    expect(notifications.value[0]).toMatchObject({
      message: 'Les credencials són incorrectes.',
      variant: 'danger',
    });
  });

  it('renders custom colla name and logo from branding store', () => {
    useBranding().setBranding({
      colla_name: "Gegants d'Alcúdia",
      primary_color: '#16a34a',
      logo_url: '/storage/branding/alcudia.webp',
    });

    const wrapper = mountLoginPage();
    const img = wrapper.find('.c-login__logo');

    expect(img.attributes('src')).toBe('/storage/branding/alcudia.webp');
    expect(img.attributes('alt')).toBe("Gegants d'Alcúdia");
  });
});
