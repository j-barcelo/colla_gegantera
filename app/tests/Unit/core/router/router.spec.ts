import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import router from '@/core/router/index';

const getStoredTokenMock = vi.fn();
const getApiBaseUrlMock = vi.fn(() => '');
vi.mock('@shared/core/utils/api', () => ({
  getStoredToken: () => getStoredTokenMock(),
  getApiBaseUrl: () => getApiBaseUrlMock(),
}));

const isGenericCollaModeMock = vi.fn(() => false);
vi.mock('@/core/services/collas', () => ({
  isGenericCollaMode: () => isGenericCollaModeMock(),
}));

const userMock = ref<{ id: number; role?: string } | null>(null);
const fetchUserMock = vi.fn().mockResolvedValue({});

vi.mock('@/modules/auth/composables/useAuth', () => ({
  useAuth: () => ({
    user: userMock,
    fetchUser: fetchUserMock,
  }),
}));

describe('Router navigation guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userMock.value = null;
    isGenericCollaModeMock.mockReturnValue(false);
    getApiBaseUrlMock.mockReturnValue('');
  });

  it('redirects to Login when unauthenticated user accesses a protected route', async () => {
    getStoredTokenMock.mockReturnValue(null);

    await router.push('/tabs/home');
    expect(router.currentRoute.value.name).toBe('Login');
  });

  it('redirects to /tabs/home when authenticated user accesses a guest-only route', async () => {
    getStoredTokenMock.mockReturnValue('valid-token');
    userMock.value = { id: 1, role: 'member' };

    await router.push('/tabs/home');
    await router.push('/login');
    expect(router.currentRoute.value.path).toBe('/tabs/home');
  });

  it('fetches user details if authenticated and user is null in memory', async () => {
    getStoredTokenMock.mockReturnValue('valid-token');
    userMock.value = null;

    await router.push('/tabs/profile');
    expect(fetchUserMock).toHaveBeenCalled();
  });

  it('blocks access to admin route if user is not admin', async () => {
    getStoredTokenMock.mockReturnValue('valid-token');
    userMock.value = { id: 1, role: 'member' };

    await router.push('/admin');
    expect(router.currentRoute.value.path).toBe('/tabs/home');
  });

  it('allows access to admin route if user is admin', async () => {
    getStoredTokenMock.mockReturnValue('valid-token');
    userMock.value = { id: 1, role: 'admin' };

    await router.push('/admin');
    expect(router.currentRoute.value.name).toBe('Admin');
  });

  it('redirects to ConnectColla in generic mode when no colla URL is configured', async () => {
    isGenericCollaModeMock.mockReturnValue(true);
    getStoredTokenMock.mockReturnValue(null);
    getApiBaseUrlMock.mockReturnValue('');

    await router.push('/login');
    expect(router.currentRoute.value.name).toBe('ConnectColla');
  });
});
