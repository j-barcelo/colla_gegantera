import { computed, ref } from 'vue';
import { sharedCa } from '@shared/locales/ca';
import type { RoleOption, User, UserRole } from '@/modules/auth/types/auth';
import { apiFetch } from '@shared/core/utils/api';

const adminUsers = ref<User[]>([]);
const availableRoles = ref<RoleOption[]>([]);
const isLoadingUsers = ref<boolean>(false);
const usersError = ref<string | null>(null);

async function fetchRoles(): Promise<RoleOption[]> {
  const response = await apiFetch<{ data: RoleOption[] }>('/api/admin/roles');
  availableRoles.value = response.data;
  return response.data;
}

async function fetchAdminUsers(): Promise<User[]> {
  isLoadingUsers.value = true;
  usersError.value = null;

  try {
    const response = await apiFetch<{ data: User[] }>('/api/admin/users');
    adminUsers.value = response.data;
    return response.data;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : sharedCa.feedback.adminUsersFetchError;
    usersError.value = message;
    throw err;
  } finally {
    isLoadingUsers.value = false;
  }
}

async function addAllowedEmail(email: string): Promise<User> {
  isLoadingUsers.value = true;
  usersError.value = null;

  try {
    const response = await apiFetch<{ message: string; data: User }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });

    adminUsers.value = [...adminUsers.value, response.data];
    return response.data;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : sharedCa.feedback.adminUsersInviteError;
    usersError.value = message;
    throw err;
  } finally {
    isLoadingUsers.value = false;
  }
}

async function updateUser(userId: number | string, data: Partial<User>): Promise<User> {
  isLoadingUsers.value = true;
  usersError.value = null;

  try {
    const response = await apiFetch<{ message: string; data: User }>(`/api/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });

    adminUsers.value = adminUsers.value.map((u) => (String(u.id) === String(userId) ? { ...u, ...response.data } : u));
    return response.data;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : sharedCa.feedback.adminUsersUpdateError;
    usersError.value = message;
    throw err;
  } finally {
    isLoadingUsers.value = false;
  }
}

async function updateUserRole(userId: number | string, role: UserRole): Promise<User> {
  return updateUser(userId, { role });
}

async function updateUserAvatar(userId: number | string, file: File): Promise<User> {
  isLoadingUsers.value = true;
  usersError.value = null;

  try {
    const formData = new FormData();
    formData.append('avatar', file);

    const response = await apiFetch<{ message: string; data: User }>(`/api/admin/users/${userId}/avatar`, {
      method: 'POST',
      body: formData,
    });

    adminUsers.value = adminUsers.value.map((u) => (String(u.id) === String(userId) ? { ...u, ...response.data } : u));
    return response.data;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : sharedCa.feedback.avatarUpdateErrorFallback;
    usersError.value = message;
    throw err;
  } finally {
    isLoadingUsers.value = false;
  }
}

async function removeUserOrInvitation(userId: number | string): Promise<void> {
  isLoadingUsers.value = true;
  usersError.value = null;

  try {
    await apiFetch(`/api/admin/users/${userId}`, { method: 'DELETE' });

    adminUsers.value = adminUsers.value.filter((u) => String(u.id) !== String(userId));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : sharedCa.feedback.adminUsersDeleteError;
    usersError.value = message;
    throw err;
  } finally {
    isLoadingUsers.value = false;
  }
}

export function useAdminUsers() {
  return {
    users: computed(() => adminUsers.value),
    roles: computed(() => availableRoles.value),
    totalUsers: computed(() => adminUsers.value.length),
    isLoading: computed(() => isLoadingUsers.value),
    error: computed(() => usersError.value),
    fetchUsers: fetchAdminUsers,
    fetchRoles,
    addAllowedEmail,
    updateUser,
    updateUserRole,
    updateUserAvatar,
    removeUserOrInvitation,
  };
}
