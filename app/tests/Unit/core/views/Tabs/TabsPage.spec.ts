import { instantTransition } from '@/core/utils/pageTransitions';
import TabsPage from '@/core/views/Tabs/TabsPage.vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';

const currentRoute = reactive({
  path: '/home',
});

const navigateMock = vi.fn();
const isDesktopMock = ref(false);
const isAdminMock = ref(false);

interface CapturedGestureOptions {
  canStart?: (detail: { startX: number; event: { target: EventTarget | null } }) => boolean;
  onMove?: (detail: { deltaX: number; velocityX: number }) => void;
  onEnd?: (detail: { deltaX: number; velocityX: number }) => void;
}

let capturedGesture: CapturedGestureOptions | null = null;

vi.mock('vue-router', () => ({
  useRoute: () => currentRoute,
}));

vi.mock('@ionic/vue', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/vue')>();
  return {
    ...actual,
    useIonRouter: () => ({ navigate: navigateMock }),
    createGesture: (options: CapturedGestureOptions) => {
      capturedGesture = options;
      return { enable: vi.fn(), destroy: vi.fn() };
    },
  };
});

vi.mock('@/core/composables/useDesktopViewport', () => ({
  useDesktopViewport: () => ({ isDesktop: isDesktopMock }),
}));

const userMock = ref<{ name: string; avatar?: string } | null>({
  name: 'Pere Joan',
  avatar: 'https://example.com/avatar.jpg',
});

vi.mock('@/modules/auth/composables/useAuth', () => ({
  useAuth: () => ({
    user: userMock,
    isAdmin: isAdminMock,
  }),
}));

describe('TabsPage.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    currentRoute.path = '/home';
    isDesktopMock.value = false;
    isAdminMock.value = false;
    capturedGesture = null;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const mountTabsPage = () =>
    mount(TabsPage, {
      global: {
        stubs: {
          'ion-page': { template: '<div class="c-tabs-page"><slot /></div>' },
          'ion-tabs': {
            name: 'IonTabs',
            template: '<div><slot /></div>',
            emits: ['ion-tabs-did-change'],
          },
          'ion-router-outlet': {
            template:
              '<div class="router-outlet-stub"><div class="c-admin-page ion-page-hidden"></div><div class="c-home-page"></div><div class="c-gallery-page ion-page-hidden"></div><div class="c-profile-page ion-page-hidden"></div></div>',
          },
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
    currentRoute.path = '/profile';
    const wrapper = mountTabsPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'UserAvatar' }).exists()).toBe(true);
    expect(wrapper.find('.c-safe-area-strip--light').exists()).toBe(true);

    currentRoute.path = '/gallery';
    await flushPromises();
    expect(wrapper.find('button[data-tab="gallery"]').exists()).toBe(true);
    expect(wrapper.find('nav').classes()).toContain('c-app-tab-bar--dark');
    expect(wrapper.find('.c-safe-area-strip--dark').exists()).toBe(true);
  });

  it('tracks finger drag 1:1, cancels below threshold, and commits navigation on mobile/tablet only', async () => {
    isAdminMock.value = true;
    const wrapper = mountTabsPage();
    await flushPromises();

    const homeEl = wrapper.find('.c-home-page').element as HTMLElement;
    const galleryEl = wrapper.find('.c-gallery-page').element as HTMLElement;

    expect(capturedGesture).not.toBeNull();
    expect(capturedGesture?.canStart?.({ startX: 120, event: { target: document.body } })).toBe(true);

    // Partial drag left reveals Gallery peeking beside Home and cancels cleanly on release
    capturedGesture?.onMove?.({ deltaX: -40, velocityX: -0.05 });
    expect(homeEl.style.transform).toBe('translate3d(-40px, 0px, 0px)');
    expect(galleryEl.classList.contains('ion-page-hidden')).toBe(false);

    capturedGesture?.onEnd?.({ deltaX: -40, velocityX: -0.05 });
    vi.runAllTimers();
    expect(navigateMock).not.toHaveBeenCalled();
    expect(galleryEl.classList.contains('ion-page-hidden')).toBe(true);
    expect(homeEl.style.transform).toBe('');

    // Full swipe left commits Home -> Gallery with instantTransition
    capturedGesture?.onMove?.({ deltaX: -180, velocityX: -0.5 });
    capturedGesture?.onEnd?.({ deltaX: -180, velocityX: -0.5 });
    vi.runAllTimers();
    expect(navigateMock).toHaveBeenLastCalledWith('/gallery', 'none', 'push', instantTransition);

    // Swipe right on Home commits Home -> Admin (when admin)
    capturedGesture?.onMove?.({ deltaX: 180, velocityX: 0.5 });
    capturedGesture?.onEnd?.({ deltaX: 180, velocityX: 0.5 });
    vi.runAllTimers();
    expect(navigateMock).toHaveBeenLastCalledWith('/admin', 'none', 'push', instantTransition);

    // On /admin, tab bar is hidden and swipe left returns to Home
    currentRoute.path = '/admin';
    await flushPromises();
    expect((wrapper.find('nav').element as HTMLElement).style.display).toBe('none');

    capturedGesture?.onMove?.({ deltaX: -180, velocityX: -0.5 });
    capturedGesture?.onEnd?.({ deltaX: -180, velocityX: -0.5 });
    vi.runAllTimers();
    expect(navigateMock).toHaveBeenLastCalledWith('/home', 'none', 'push', instantTransition);

    // Disabled on desktop
    navigateMock.mockClear();
    isDesktopMock.value = true;
    expect(capturedGesture?.canStart?.({ startX: 120, event: { target: document.body } })).toBe(false);
  });
});
