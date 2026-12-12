import { hydrateSavedCollas, resetSavedCollasState } from '@/core/services/collas';
import { useNotification } from '@shared';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ConnectCollaPage from '@/modules/auth/views/ConnectColla/ConnectCollaPage.vue';

const replaceMock = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({
    replace: replaceMock,
  }),
}));

describe('ConnectCollaPage.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetSavedCollasState();
    useNotification().clearNotifications();
  });

  const mountPage = () =>
    mount(ConnectCollaPage, {
      global: {
        stubs: {
          'ion-page': { template: '<div><slot /></div>' },
          'ion-content': { template: '<div><slot /></div>' },
          'ion-icon': true,
          'ion-spinner': true,
          'router-link': { template: '<a><slot /></a>' },
        },
      },
    });

  it('validates empty URL before submitting', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mountPage();
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(replaceMock).not.toHaveBeenCalled();
    expect(wrapper.find('#colla-url').attributes('aria-invalid')).toBe('true');
  });

  it('connects to valid colla server and redirects to login', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: { colla_name: 'Gegants Test', primary_color: '#00aae3', logo_url: null },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mountPage();
    await wrapper.find('#colla-url').setValue('https://gegants-test.cat');
    await wrapper.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith('https://gegants-test.cat/api/branding', {
      headers: { Accept: 'application/json' },
    });
    expect(replaceMock).toHaveBeenCalledWith('/login');
  });

  it('shows only full-width connect button when no colla is saved yet', () => {
    const wrapper = mountPage();
    expect(wrapper.find('[data-testid="submit-connect-btn"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="cancel-connect-btn"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="close-connect-btn"]').exists()).toBe(false);
  });

  it('shows close button and cancel/connect footer when there is already at least one saved colla', async () => {
    hydrateSavedCollas(JSON.stringify([{ url: 'https://colla.cat', name: 'Colla' }]));

    const wrapper = mountPage();
    expect(wrapper.find('[data-testid="close-connect-btn"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="cancel-connect-btn"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="submit-connect-btn"]').exists()).toBe(true);

    await wrapper.find('[data-testid="close-connect-btn"]').trigger('click');
    expect(replaceMock).toHaveBeenCalledWith('/login');
  });
});
