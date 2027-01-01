import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';
import TabsPage from '@/core/views/Tabs/TabsPage.vue';

const currentRoute = reactive({
  path: '/tabs/home',
});

vi.mock('vue-router', () => ({
  useRoute: () => currentRoute,
}));

const userMock = ref<{ name: string; avatar?: string } | null>({
  name: 'Pere Joan',
  avatar: 'https://example.com/avatar.jpg',
});

vi.mock('@/modules/auth/composables/useAuth', () => ({
  useAuth: () => ({
    user: userMock,
  }),
}));

describe('TabsPage.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentRoute.path = '/tabs/home';
  });

  const mountTabsPage = () =>
    mount(TabsPage, {
      global: {
        stubs: {
          'ion-page': { template: '<div><slot /></div>' },
          'ion-tabs': {
            name: 'IonTabs',
            template: '<div><slot /></div>',
            emits: ['ion-tabs-did-change'],
          },
          'ion-router-outlet': { template: '<div class="router-outlet-stub" />' },
          'ion-tab-bar': { template: '<nav><slot /></nav>' },
          'ion-tab-button': {
            template: '<button :data-tab="$attrs.tab" :aria-label="$attrs[\'aria-label\']"><slot /></button>',
          },
          'ion-icon': true,
          'ion-label': { template: '<span class="ion-label-stub"><slot /></span>' },
          UserAvatar: true,
        },
      },
    });

  it('renders tab bar items for home, gallery, and profile in compact icon-only mode', () => {
    const wrapper = mountTabsPage();

    const nav = wrapper.find('nav');
    expect(nav.classes()).toContain('c-app-tab-bar');
    expect(wrapper.findAll('.ion-label-stub')).toHaveLength(0);
    expect(wrapper.find('button[data-tab="home"]').attributes('aria-label')).toBeTruthy();
    expect(wrapper.find('button[data-tab="gallery"]').attributes('aria-label')).toBeTruthy();
    expect(wrapper.find('button[data-tab="profile"]').attributes('aria-label')).toBeTruthy();
  });

  it('updates current tab based on route changes', async () => {
    currentRoute.path = '/tabs/profile';
    const wrapper = mountTabsPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'UserAvatar' }).exists()).toBe(true);
    expect(wrapper.find('.c-safe-area-strip--light').exists()).toBe(true);

    currentRoute.path = '/tabs/gallery';
    await flushPromises();
    expect(wrapper.find('button[data-tab="gallery"]').exists()).toBe(true);
    expect(wrapper.find('nav').classes()).toContain('c-app-tab-bar--dark');
    expect(wrapper.find('.c-safe-area-strip--dark').exists()).toBe(true);
  });
});
