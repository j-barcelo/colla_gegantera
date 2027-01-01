import ForgotPasswordPage from '@/modules/auth/views/ForgotPassword/ForgotPasswordPage.vue';
import { useBranding, useNotification } from '@shared';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pushMock = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

describe('ForgotPasswordPage.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useBranding().resetBranding();
    useNotification().clearNotifications();
  });

  const mountPage = () =>
    mount(ForgotPasswordPage, {
      global: {
        stubs: {
          'ion-page': { template: '<div><slot /></div>' },
          'ion-content': { template: '<div><slot /></div>' },
          'router-link': true,
        },
      },
    });

  it('requests a reset code and moves to the reset step', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ message: 'ok-sent' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mountPage();
    await wrapper.find('#forgot-email').setValue('anna@colla.cat');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/forgot-password'),
      expect.objectContaining({ method: 'POST' }),
    );
    expect(wrapper.find('#reset-code').exists()).toBe(true);
  });

  it('validates the 6-digit code before submitting reset', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ message: 'ok-sent' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mountPage();
    await wrapper.find('#forgot-email').setValue('anna@colla.cat');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    await wrapper.find('#reset-code').setValue('12ab');
    await wrapper.find('#reset-password').setValue('new-password-123');
    await wrapper.find('#reset-password-confirmation').setValue('new-password-123');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(wrapper.find('#reset-code').attributes('aria-invalid')).toBe('true');
  });

  it('resets password and navigates back to login on success', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ message: 'ok-sent' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ message: 'ok-reset' }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mountPage();
    await wrapper.find('#forgot-email').setValue('anna@colla.cat');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    await wrapper.find('#reset-code').setValue('123456');
    await wrapper.find('#reset-password').setValue('new-password-123');
    await wrapper.find('#reset-password-confirmation').setValue('new-password-123');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('/api/reset-password'),
      expect.objectContaining({ method: 'POST' }),
    );
    expect(pushMock).toHaveBeenCalledWith('/login');
  });
});
