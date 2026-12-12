import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sharedCa } from '@shared/locales/ca';
import type { AuthResponse, User } from '@/modules/auth/types/auth';
import * as apiModule from '@shared/core/utils/api';
import { syncAuthToken, syncCurrentUser, useAuth } from '@/modules/auth/composables/useAuth';

vi.mock('@shared/core/utils/api', async () => {
  const actual = await vi.importActual<typeof import('@shared/core/utils/api')>('@shared/core/utils/api');
  return {
    ...actual,
    apiFetch: vi.fn(),
    getStoredToken: vi.fn(() => 'mock-token'),
    setStoredToken: vi.fn(),
    removeStoredToken: vi.fn(),
  };
});

describe('useAuth composable', () => {
  beforeEach(async () => {
    syncAuthToken(null);
    await useAuth().fetchUser();
    syncAuthToken('mock-token');
    vi.clearAllMocks();
  });

  it('logs in via POST /api/login, persists session, and tracks loading state', async () => {
    const authResponse: AuthResponse = {
      user: { id: 1, name: 'Miquel', email: 'miquel@gegantsinca.com', role: 'admin' },
      token: 'login-token-123',
      token_type: 'Bearer',
    };
    let loadingDuringRequest = false;

    const { login, user, token, isAuthenticated, isAdmin, isLoading, error } = useAuth();

    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringRequest = isLoading.value;
      return authResponse;
    });

    const result = await login({ email: 'miquel@gegantsinca.com', password: 'secret' });

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'miquel@gegantsinca.com', password: 'secret' }),
    });
    expect(loadingDuringRequest).toBe(true);
    expect(result).toEqual(authResponse);
    expect(user.value).toEqual(authResponse.user);
    expect(token.value).toBe('login-token-123');
    expect(apiModule.setStoredToken).toHaveBeenCalledWith('login-token-123');
    expect(isAuthenticated.value).toBe(true);
    expect(isAdmin.value).toBe(true);
    expect(isLoading.value).toBe(false);
    expect(error.value).toBeNull();
  });

  it('sets fallback authError when login fails with a non-Error value', async () => {
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('network failure');

    const { login, error, isLoading } = useAuth();

    await expect(login({ email: 'miquel@gegantsinca.com', password: 'bad' })).rejects.toBe('network failure');

    expect(error.value).toBe(sharedCa.feedback.loginFallback);
    expect(isLoading.value).toBe(false);
  });

  it('registers via POST /api/register, persists session, and updates auth state', async () => {
    const authResponse: AuthResponse = {
      user: { id: 2, name: 'Maria', email: 'maria@gegantsinca.com', role: 'member' },
      token: 'register-token-456',
      token_type: 'Bearer',
    };
    const registerData = {
      name: 'Maria',
      surname: 'Genovard',
      email: 'maria@gegantsinca.com',
      password: 'password123',
      password_confirmation: 'password123',
    };

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce(authResponse);

    const { register, user, token, isAuthenticated, isAdmin, isLoading, error } = useAuth();
    const result = await register(registerData);

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/register', {
      method: 'POST',
      body: JSON.stringify(registerData),
    });
    expect(result).toEqual(authResponse);
    expect(user.value).toEqual(authResponse.user);
    expect(token.value).toBe('register-token-456');
    expect(apiModule.setStoredToken).toHaveBeenCalledWith('register-token-456');
    expect(isAuthenticated.value).toBe(true);
    expect(isAdmin.value).toBe(false);
    expect(isLoading.value).toBe(false);
    expect(error.value).toBeNull();
  });

  it('sets fallback authError when register fails with a non-Error value', async () => {
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('register failed');

    const { register, error, isLoading } = useAuth();

    await expect(
      register({
        name: 'Maria',
        surname: 'Genovard',
        email: 'maria@gegantsinca.com',
        password: 'password123',
        password_confirmation: 'password123',
      }),
    ).rejects.toBe('register failed');

    expect(error.value).toBe(sharedCa.feedback.registerErrorFallback);
    expect(isLoading.value).toBe(false);
  });

  it('logs out via POST /api/logout when a token exists and clears local session', async () => {
    const { fetchUser, logout, user, token, isAuthenticated, isLoading } = useAuth();
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      user: { id: 1, name: 'Miquel', email: 'miquel@gegantsinca.com', role: 'member' },
    });
    await fetchUser();
    vi.clearAllMocks();

    let loadingDuringRequest = false;
    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringRequest = isLoading.value;
      return { message: 'ok' };
    });

    await logout();

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/logout', { method: 'POST' });
    expect(loadingDuringRequest).toBe(true);
    expect(user.value).toBeNull();
    expect(token.value).toBeNull();
    expect(apiModule.removeStoredToken).toHaveBeenCalledTimes(1);
    expect(isAuthenticated.value).toBe(false);
    expect(isLoading.value).toBe(false);
  });

  it('still clears local session when POST /api/logout fails', async () => {
    const { fetchUser, logout, user, token, isLoading } = useAuth();
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      user: { id: 1, name: 'Miquel', email: 'miquel@gegantsinca.com', role: 'member' },
    });
    await fetchUser();
    vi.clearAllMocks();

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('Token expired'));

    await expect(logout()).resolves.toBeUndefined();

    expect(user.value).toBeNull();
    expect(token.value).toBeNull();
    expect(apiModule.removeStoredToken).toHaveBeenCalledTimes(1);
    expect(isLoading.value).toBe(false);
  });

  it('skips API call on logout when there is no token and clears session', async () => {
    const { logout, user, token, isLoading } = useAuth();
    syncAuthToken(null);

    await logout();

    expect(apiModule.apiFetch).not.toHaveBeenCalled();
    expect(user.value).toBeNull();
    expect(token.value).toBeNull();
    expect(apiModule.removeStoredToken).toHaveBeenCalledTimes(1);
    expect(isLoading.value).toBe(false);
  });

  it('returns null without calling API when fetchUser has no token', async () => {
    const { fetchUser, user, token, isAuthenticated, isAdmin } = useAuth();
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      user: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'admin' },
    });
    await fetchUser();
    vi.clearAllMocks();

    syncAuthToken(null);
    const result = await fetchUser();

    expect(result).toBeNull();
    expect(apiModule.apiFetch).not.toHaveBeenCalled();
    expect(user.value).toBeNull();
    expect(token.value).toBeNull();
    expect(isAuthenticated.value).toBe(false);
    expect(isAdmin.value).toBe(false);
  });

  it('fetches current user via GET /api/user and tracks loading state', async () => {
    const adminUser: User = { id: 1, name: 'Admin', email: 'admin@example.com', role: 'admin' };
    const { fetchUser, user, isAdmin, isAuthenticated, isLoading } = useAuth();
    let loadingDuringRequest = false;

    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringRequest = isLoading.value;
      return { user: adminUser };
    });

    const result = await fetchUser();

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/user');
    expect(loadingDuringRequest).toBe(true);
    expect(result).toEqual(adminUser);
    expect(user.value).toEqual(adminUser);
    expect(isAdmin.value).toBe(true);
    expect(isAuthenticated.value).toBe(true);
    expect(isLoading.value).toBe(false);
  });

  it('clears session and returns null when fetchUser fails', async () => {
    const { fetchUser, user, token, isLoading } = useAuth();
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('Unauthorized'));

    const result = await fetchUser();

    expect(result).toBeNull();
    expect(user.value).toBeNull();
    expect(token.value).toBeNull();
    expect(apiModule.removeStoredToken).toHaveBeenCalledTimes(1);
    expect(isLoading.value).toBe(false);
  });

  it('updates user profile via PUT /api/user and updates currentUser state', async () => {
    const updatedUser: User = {
      id: 1,
      name: 'Miquel',
      surname: 'Pons Gomila',
      username: 'mponsgomila',
      email: 'miquelpons@gegantsinca.com',
      phone: '668 30 58 60',
      address: 'Jaume I nº33, Inca, Illes Balears',
    };

    const { updateProfile, user, isLoading, error } = useAuth();
    let loadingDuringRequest = false;

    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringRequest = isLoading.value;
      return { user: updatedUser };
    });

    const result = await updateProfile({
      name: updatedUser.name,
      surname: updatedUser.surname || '',
      username: updatedUser.username,
      email: updatedUser.email,
      phone: updatedUser.phone,
      address: updatedUser.address,
    });

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/user', {
      method: 'PUT',
      body: JSON.stringify({
        name: updatedUser.name,
        surname: updatedUser.surname,
        username: updatedUser.username,
        email: updatedUser.email,
        phone: updatedUser.phone,
        address: updatedUser.address,
      }),
    });
    expect(loadingDuringRequest).toBe(true);
    expect(result).toEqual(updatedUser);
    expect(user.value).toEqual(updatedUser);
    expect(isLoading.value).toBe(false);
    expect(error.value).toBeNull();
  });

  it('sets authError and rethrows when updateProfile fails', async () => {
    const apiErr = new Error('El correu ja està en ús.');
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(apiErr);

    const { updateProfile, error, isLoading } = useAuth();

    await expect(
      updateProfile({
        name: 'Miquel',
        surname: 'Pons',
        email: 'duplicat@gegantsinca.com',
      }),
    ).rejects.toThrow('El correu ja està en ús.');

    expect(error.value).toBe('El correu ja està en ús.');
    expect(isLoading.value).toBe(false);
  });

  it('updates password via PUT /api/user/password', async () => {
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      message: 'Contrasenya actualitzada correctament.',
    });

    const { updatePassword, isLoading, error } = useAuth();

    const result = await updatePassword({
      current_password: 'old-password-123',
      password: 'new-password-456',
      password_confirmation: 'new-password-456',
    });

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/user/password', {
      method: 'PUT',
      body: JSON.stringify({
        current_password: 'old-password-123',
        password: 'new-password-456',
        password_confirmation: 'new-password-456',
      }),
    });
    expect(result).toEqual({ message: 'Contrasenya actualitzada correctament.' });
    expect(isLoading.value).toBe(false);
    expect(error.value).toBeNull();
  });

  it('sets authError and rethrows when updatePassword fails', async () => {
    const apiErr = new Error('La contrasenya actual no és correcta.');
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(apiErr);

    const { updatePassword, error, isLoading } = useAuth();

    await expect(
      updatePassword({
        current_password: 'wrong',
        password: 'new-password-456',
        password_confirmation: 'new-password-456',
      }),
    ).rejects.toThrow('La contrasenya actual no és correcta.');

    expect(error.value).toBe('La contrasenya actual no és correcta.');
    expect(isLoading.value).toBe(false);
  });

  it('uploads avatar via POST /api/user/avatar with FormData and updates user state', async () => {
    const updatedUser: User = {
      id: 1,
      name: 'Miquel',
      surname: 'Pons Gomila',
      email: 'miquelpons@gegantsinca.com',
      avatar: '/storage/avatars/new-avatar.png',
    };

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ user: updatedUser });

    const { updateAvatar, user, isLoading, error } = useAuth();
    const file = new File(['image-content'], 'avatar.png', { type: 'image/png' });

    const result = await updateAvatar(file);

    expect(apiModule.apiFetch).toHaveBeenCalledTimes(1);
    const [endpoint, options] = vi.mocked(apiModule.apiFetch).mock.calls[0];
    expect(endpoint).toBe('/api/user/avatar');
    expect(options?.method).toBe('POST');
    expect(options?.body).toBeInstanceOf(FormData);
    expect((options?.body as FormData).get('avatar')).toBe(file);
    expect(result).toEqual(updatedUser);
    expect(user.value?.avatar).toBe('/storage/avatars/new-avatar.png');
    expect(isLoading.value).toBe(false);
    expect(error.value).toBeNull();
  });

  it('syncs partial updates into currentUser only when a user is loaded', async () => {
    const { fetchUser, user } = useAuth();

    syncCurrentUser({ name: 'ShouldNotApply' });
    expect(user.value).toBeNull();

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      user: { id: 1, name: 'Miquel', email: 'miquel@example.com', role: 'member' },
    });
    await fetchUser();

    syncCurrentUser({ name: 'Miquel Actualitzat' });
    expect(user.value).toEqual({
      id: 1,
      name: 'Miquel Actualitzat',
      email: 'miquel@example.com',
      role: 'member',
    });
  });

  it('computes isAuthenticated as strict boolean requiring both token and user', async () => {
    const { fetchUser, isAuthenticated, isAdmin } = useAuth();

    // Token present, user null
    expect(isAuthenticated.value).toBe(false);
    expect(isAdmin.value).toBe(false);

    // Token present, user present
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      user: { id: 1, name: 'Member', email: 'member@example.com', role: 'member' },
    });
    await fetchUser();
    expect(isAuthenticated.value).toBe(true);
    expect(isAdmin.value).toBe(false);

    // Token null, user still present
    syncAuthToken(null);
    expect(isAuthenticated.value).toBe(false);

    // Empty string token, user still present
    syncAuthToken('');
    expect(isAuthenticated.value).toBe(false);
  });
});
