import { computed, ref } from 'vue';
import { apiFetch } from '../../../core/utils/api';
import type { TrustedColla, TrustedCollaInvitation, TrustedCollaPreview } from '../types/collaLinks';

const trustedCollas = ref<TrustedColla[]>([]);
const collaLinksEnabled = ref<boolean>(true);
const isLoadingTrustedCollas = ref<boolean>(false);

function sortByName(list: TrustedColla[]): TrustedColla[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'ca'));
}

async function fetchTrustedCollas(): Promise<TrustedColla[]> {
  isLoadingTrustedCollas.value = true;

  try {
    const response = await apiFetch<{ data: TrustedColla[]; meta?: { colla_links_enabled?: boolean } }>(
      '/api/admin/trusted-collas',
    );
    trustedCollas.value = sortByName(response.data);
    if (typeof response.meta?.colla_links_enabled === 'boolean') {
      collaLinksEnabled.value = response.meta.colla_links_enabled;
    }
    return trustedCollas.value;
  } finally {
    isLoadingTrustedCollas.value = false;
  }
}

async function generateInvitation(): Promise<TrustedCollaInvitation> {
  const response = await apiFetch<{ message: string; data: TrustedCollaInvitation }>(
    '/api/admin/trusted-collas/invitations',
    { method: 'POST' },
  );

  return response.data;
}

async function previewTrustedColla(apiUrl: string): Promise<TrustedCollaPreview> {
  const response = await apiFetch<{ data: TrustedCollaPreview }>('/api/admin/trusted-collas/preview', {
    method: 'POST',
    body: JSON.stringify({ api_url: apiUrl }),
  });

  return response.data;
}

async function connectTrustedColla(apiUrl: string, code: string): Promise<TrustedColla> {
  const response = await apiFetch<{ message: string; data: TrustedColla }>('/api/admin/trusted-collas/connect', {
    method: 'POST',
    body: JSON.stringify({ api_url: apiUrl, code }),
  });

  trustedCollas.value = sortByName([...trustedCollas.value.filter((item) => item.id !== response.data.id), response.data]);
  return response.data;
}

async function unlinkTrustedColla(collaId: number): Promise<void> {
  await apiFetch<{ message: string }>(`/api/admin/trusted-collas/${collaId}`, {
    method: 'DELETE',
  });

  trustedCollas.value = trustedCollas.value.filter((item) => item.id !== collaId);
}

async function refreshTrustedCollas(): Promise<TrustedColla[]> {
  const response = await apiFetch<{ data: TrustedColla[] }>('/api/admin/trusted-collas/refresh', {
    method: 'POST',
  });

  trustedCollas.value = sortByName(response.data);
  return trustedCollas.value;
}

async function updateCollaLinksEnabled(enabled: boolean): Promise<boolean> {
  const response = await apiFetch<{ message: string; data: { colla_links_enabled: boolean } }>(
    '/api/admin/trusted-collas/settings',
    {
      method: 'PUT',
      body: JSON.stringify({ colla_links_enabled: enabled }),
    },
  );

  collaLinksEnabled.value = response.data.colla_links_enabled;
  return collaLinksEnabled.value;
}

export function resetTrustedCollasState(): void {
  trustedCollas.value = [];
  collaLinksEnabled.value = true;
  isLoadingTrustedCollas.value = false;
}

export function useTrustedCollas() {
  return {
    trustedCollas: computed(() => trustedCollas.value),
    collaLinksEnabled: computed(() => collaLinksEnabled.value),
    sendableCollas: computed(() =>
      collaLinksEnabled.value ? trustedCollas.value.filter((item) => item.can_send) : [],
    ),
    isLoading: computed(() => isLoadingTrustedCollas.value),
    fetchTrustedCollas,
    refreshTrustedCollas,
    updateCollaLinksEnabled,
    generateInvitation,
    previewTrustedColla,
    connectTrustedColla,
    unlinkTrustedColla,
  };
}
