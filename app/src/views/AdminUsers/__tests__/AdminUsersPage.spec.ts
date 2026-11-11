import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('AdminUsersPage.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mountAdminUsersPage = () =>
    mount(AdminUsersPage, {
      global: {
        stubs: {
          'ion-page': { template: '<div><slot /></div>' },
          'ion-content': { template: '<main><slot /></main>' },
          AdminUsersSection: {
            name: 'AdminUsersSection',
            template: '<div><button data-testid="back-btn" @click="$emit(\'back\')" /></div>',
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
});
