import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sharedCa } from '@shared/locales/ca';
import type { RoleOption, User } from '@/modules/auth/types/auth';
import * as apiModule from '@shared/core/utils/api';
import { useAdminUsers } from '@/modules/admin/composables/useAdminUsers';

vi.mock('@shared/core/utils/api', async () => {
  const actual = await vi.importActual<typeof import('@shared/core/utils/api')>('@shared/core/utils/api');
  return { ...actual, apiFetch: vi.fn() };
});

describe('useAdminUsers composable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches available roles via GET /api/admin/roles and updates roles state', async () => {
    const mockRoles: RoleOption[] = [
      { name: 'Administrador', slug: 'admin', is_admin: true },
      { name: 'Membre', slug: 'member', is_admin: false },
    ];

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: mockRoles });

    const { fetchRoles, roles } = useAdminUsers();
    const result = await fetchRoles();

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/admin/roles');
    expect(result).toEqual(mockRoles);
    expect(roles.value).toEqual(mockRoles);
  });

  it('fetches users via GET /api/admin/users and updates state and loading flag', async () => {
    const mockUsers: User[] = [
      { id: 1, name: 'Miquel', surname: 'Pons Gomila', email: 'miquel@example.com', role: 'admin' },
      { id: 2, name: 'Maria', surname: 'Genovard Martínez', email: 'maria@example.com', role: 'member' },
    ];
    let loadingDuringRequest = false;

    const { fetchUsers, users, totalUsers, isLoading, error } = useAdminUsers();

    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringRequest = isLoading.value;
      return { data: mockUsers };
    });

    const result = await fetchUsers();

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/admin/users');
    expect(loadingDuringRequest).toBe(true);
    expect(result).toEqual(mockUsers);
    expect(users.value).toEqual(mockUsers);
    expect(totalUsers.value).toBe(2);
    expect(isLoading.value).toBe(false);
    expect(error.value).toBeNull();
  });

  it('handles fetch errors properly for Error and non-Error rejections', async () => {
    const apiError = new Error('No autoritzat');
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(apiError);

    const { fetchUsers, error, isLoading } = useAdminUsers();

    await expect(fetchUsers()).rejects.toThrow('No autoritzat');
    expect(error.value).toBe('No autoritzat');
    expect(isLoading.value).toBe(false);

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('unexpected');
    await expect(fetchUsers()).rejects.toBe('unexpected');
    expect(error.value).toBe(sharedCa.feedback.adminUsersFetchError);
    expect(isLoading.value).toBe(false);
  });

  it('allows adding a new email for registration and tracks loading state', async () => {
    const newPendingUser: User = {
      id: 'pending_1',
      name: 'nou@example.com',
      email: 'nou@example.com',
      role: 'member',
      is_pending: true,
    };
    let loadingDuringRequest = false;

    const { addAllowedEmail, users, isLoading, error } = useAdminUsers();

    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringRequest = isLoading.value;
      return {
        message: 'Correu autoritzat correctament.',
        data: newPendingUser,
      };
    });

    const result = await addAllowedEmail('nou@example.com');

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ email: 'nou@example.com' }),
    });
    expect(loadingDuringRequest).toBe(true);
    expect(result).toEqual(newPendingUser);
    expect(users.value).toContainEqual(newPendingUser);
    expect(isLoading.value).toBe(false);
    expect(error.value).toBeNull();
  });

  it('sets error and rethrows when addAllowedEmail fails', async () => {
    const { addAllowedEmail, error, isLoading } = useAdminUsers();

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('Correu duplicat'));
    await expect(addAllowedEmail('dup@example.com')).rejects.toThrow('Correu duplicat');
    expect(error.value).toBe('Correu duplicat');
    expect(isLoading.value).toBe(false);

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('raw failure');
    await expect(addAllowedEmail('dup@example.com')).rejects.toBe('raw failure');
    expect(error.value).toBe(sharedCa.feedback.adminUsersInviteError);
    expect(isLoading.value).toBe(false);
  });

  it('updates a user role via PUT /api/admin/users/:id and merges only matching user', async () => {
    const initialUsers: User[] = [
      { id: 1, name: 'Miquel', surname: 'Pons', email: 'miquel@example.com', role: 'member' },
      { id: 2, name: 'Maria', surname: 'Genovard', email: 'maria@example.com', role: 'member' },
    ];
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: initialUsers });

    const { fetchUsers, updateUserRole, users, isLoading } = useAdminUsers();
    await fetchUsers();
    vi.clearAllMocks();

    const updatedUser: User = {
      id: 1,
      name: 'Miquel',
      email: 'miquel@example.com',
      role: 'admin',
    };
    let loadingDuringRequest = false;

    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringRequest = isLoading.value;
      return {
        message: 'Usuari actualitzat correctament.',
        data: updatedUser,
      };
    });

    const result = await updateUserRole(1, 'admin');

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/admin/users/1', {
      method: 'PUT',
      body: JSON.stringify({ role: 'admin' }),
    });
    expect(loadingDuringRequest).toBe(true);
    expect(result).toEqual(updatedUser);
    expect(users.value).toEqual([
      { id: 1, name: 'Miquel', surname: 'Pons', email: 'miquel@example.com', role: 'admin' },
      initialUsers[1],
    ]);
    expect(isLoading.value).toBe(false);
  });

  it('updates user personal details via PUT /api/admin/users/:id', async () => {
    const updatedUser: User = {
      id: 1,
      name: 'Miquel Nou',
      surname: 'Pons Nou',
      email: 'nou@example.com',
      phone: '600111222',
      address: 'Carrer Nou 2',
      role: 'admin',
    };

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      message: 'Usuari actualitzat correctament.',
      data: updatedUser,
    });

    const { updateUser, isLoading } = useAdminUsers();
    const result = await updateUser(1, {
      name: 'Miquel Nou',
      surname: 'Pons Nou',
      email: 'nou@example.com',
      phone: '600111222',
      address: 'Carrer Nou 2',
      role: 'admin',
    });

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/admin/users/1', {
      method: 'PUT',
      body: JSON.stringify({
        name: 'Miquel Nou',
        surname: 'Pons Nou',
        email: 'nou@example.com',
        phone: '600111222',
        address: 'Carrer Nou 2',
        role: 'admin',
      }),
    });
    expect(result).toEqual(updatedUser);
    expect(isLoading.value).toBe(false);
  });

  it('sets error and rethrows when updateUser fails', async () => {
    const { updateUser, error, isLoading } = useAdminUsers();

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('Dades invàlides'));
    await expect(updateUser(1, { name: '' })).rejects.toThrow('Dades invàlides');
    expect(error.value).toBe('Dades invàlides');
    expect(isLoading.value).toBe(false);

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('raw failure');
    await expect(updateUser(1, { name: '' })).rejects.toBe('raw failure');
    expect(error.value).toBe(sharedCa.feedback.adminUsersUpdateError);
    expect(isLoading.value).toBe(false);
  });

  it('updates a user avatar via POST /api/admin/users/:id/avatar and merges only matching user', async () => {
    const initialUsers: User[] = [
      { id: 1, name: 'Miquel', surname: 'Pons', email: 'miquel@example.com', role: 'admin' },
      { id: 2, name: 'Maria', surname: 'Genovard', email: 'maria@example.com', role: 'member' },
    ];
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: initialUsers });

    const { fetchUsers, updateUserAvatar, users, isLoading } = useAdminUsers();
    await fetchUsers();
    vi.clearAllMocks();

    const updatedUser: User = {
      id: 1,
      name: 'Miquel',
      email: 'miquel@example.com',
      role: 'admin',
      avatar: '/storage/avatars/new.webp',
    };
    let loadingDuringRequest = false;

    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringRequest = isLoading.value;
      return {
        message: 'Usuari actualitzat correctament.',
        data: updatedUser,
      };
    });

    const file = new File(['webp-data'], 'avatar.webp', { type: 'image/webp' });
    const result = await updateUserAvatar(1, file);

    expect(apiModule.apiFetch).toHaveBeenCalledTimes(1);
    const [endpoint, options] = vi.mocked(apiModule.apiFetch).mock.calls[0];
    expect(endpoint).toBe('/api/admin/users/1/avatar');
    expect(options?.method).toBe('POST');
    expect(options?.body).toBeInstanceOf(FormData);
    expect((options?.body as FormData).get('avatar')).toBe(file);
    expect(loadingDuringRequest).toBe(true);
    expect(result).toEqual(updatedUser);
    expect(users.value).toEqual([
      {
        id: 1,
        name: 'Miquel',
        surname: 'Pons',
        email: 'miquel@example.com',
        role: 'admin',
        avatar: '/storage/avatars/new.webp',
      },
      initialUsers[1],
    ]);
    expect(isLoading.value).toBe(false);
  });

  it('sets error and rethrows when updateUserAvatar fails', async () => {
    const { updateUserAvatar, error, isLoading } = useAdminUsers();
    const file = new File(['webp-data'], 'avatar.webp', { type: 'image/webp' });

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('Fitxer massa gran'));
    await expect(updateUserAvatar(1, file)).rejects.toThrow('Fitxer massa gran');
    expect(error.value).toBe('Fitxer massa gran');
    expect(isLoading.value).toBe(false);

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('raw failure');
    await expect(updateUserAvatar(1, file)).rejects.toBe('raw failure');
    expect(error.value).toBe(sharedCa.feedback.avatarUpdateErrorFallback);
    expect(isLoading.value).toBe(false);
  });

  it('removes a user or invitation via DELETE /api/admin/users/:id and updates local list', async () => {
    const initialUsers: User[] = [
      { id: 1, name: 'Miquel', email: 'miquel@example.com', role: 'admin' },
      { id: 'pending_1', name: 'nou@example.com', email: 'nou@example.com', role: 'member', is_pending: true },
    ];
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: initialUsers });

    const { fetchUsers, removeUserOrInvitation, users, isLoading } = useAdminUsers();
    await fetchUsers();
    vi.clearAllMocks();

    let loadingDuringRequest = false;
    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringRequest = isLoading.value;
      return { message: 'Invitació eliminada correctament.' };
    });

    await removeUserOrInvitation('pending_1');

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/admin/users/pending_1', {
      method: 'DELETE',
    });
    expect(loadingDuringRequest).toBe(true);
    expect(users.value).toEqual([initialUsers[0]]);
    expect(isLoading.value).toBe(false);
  });

  it('sets error and rethrows when removeUserOrInvitation fails', async () => {
    const { removeUserOrInvitation, error, isLoading } = useAdminUsers();

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('No es pot eliminar'));
    await expect(removeUserOrInvitation(1)).rejects.toThrow('No es pot eliminar');
    expect(error.value).toBe('No es pot eliminar');
    expect(isLoading.value).toBe(false);

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('raw failure');
    await expect(removeUserOrInvitation(1)).rejects.toBe('raw failure');
    expect(error.value).toBe(sharedCa.feedback.adminUsersDeleteError);
    expect(isLoading.value).toBe(false);
  });
});
