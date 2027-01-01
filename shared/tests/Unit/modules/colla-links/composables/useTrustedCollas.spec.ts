import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  resetTrustedCollasState,
  useTrustedCollas,
} from '../../../../../src/modules/colla-links/composables/useTrustedCollas';
import type { TrustedColla } from '../../../../../src/modules/colla-links/types/collaLinks';

vi.mock('../../../../../src/core/utils/api', () => ({
  apiFetch: vi.fn(),
}));

import { apiFetch } from '../../../../../src/core/utils/api';

const mockApiFetch = vi.mocked(apiFetch);

const makeColla = (overrides: Partial<TrustedColla> = {}): TrustedColla => ({
  id: 1,
  name: 'Colla Beta',
  api_url: 'https://colla-beta.cat',
  logo_url: null,
  can_send: true,
  can_receive: true,
  last_synced_at: null,
  created_at: null,
  updated_at: null,
  ...overrides,
});

describe('useTrustedCollas', () => {
  beforeEach(() => {
    resetTrustedCollasState();
    vi.clearAllMocks();
  });

  afterEach(() => {
    resetTrustedCollasState();
  });

  it('fetches, sorts alphabetically, tracks isLoading, applies meta flag, and filters sendable collas', async () => {
    let resolveFetch: ((value: unknown) => void) | null = null;
    mockApiFetch.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const { fetchTrustedCollas, trustedCollas, sendableCollas, collaLinksEnabled, isLoading } = useTrustedCollas();
    expect(isLoading.value).toBe(false);

    const pending = fetchTrustedCollas();
    expect(isLoading.value).toBe(true);

    resolveFetch?.({
      data: [
        makeColla({ id: 2, name: 'Colla Zeta', can_send: false }),
        makeColla({ id: 1, name: 'Colla Alfa', can_send: true }),
      ],
      meta: { colla_links_enabled: false },
    });

    const result = await pending;

    expect(isLoading.value).toBe(false);
    expect(mockApiFetch).toHaveBeenCalledWith('/api/admin/trusted-collas');
    expect(result.map((c) => c.name)).toEqual(['Colla Alfa', 'Colla Zeta']);
    expect(trustedCollas.value.map((c) => c.name)).toEqual(['Colla Alfa', 'Colla Zeta']);
    expect(collaLinksEnabled.value).toBe(false);
    expect(sendableCollas.value).toEqual([]);

    // When meta omits colla_links_enabled, previous boolean value is preserved; when true, sendableCollas filters by can_send
    mockApiFetch.mockResolvedValueOnce({
      data: [
        makeColla({ id: 2, name: 'Colla Zeta', can_send: false }),
        makeColla({ id: 1, name: 'Colla Alfa', can_send: true }),
      ],
      meta: { colla_links_enabled: true },
    });
    await fetchTrustedCollas();
    expect(collaLinksEnabled.value).toBe(true);
    expect(sendableCollas.value.map((c) => c.name)).toEqual(['Colla Alfa']);

    // Resets isLoading even if fetch rejects
    mockApiFetch.mockRejectedValueOnce(new Error('Network error'));
    await expect(fetchTrustedCollas()).rejects.toThrow('Network error');
    expect(isLoading.value).toBe(false);
  });

  it('connects (deduplicating and sorting) and unlinks only the target colla', async () => {
    const existing = makeColla({ id: 1, name: 'Colla Beta' });
    const connected = makeColla({ id: 3, name: 'Colla Alfa' });
    const updatedConnected = makeColla({ id: 3, name: 'Colla Alfa Renovada' });

    mockApiFetch
      .mockResolvedValueOnce({ data: [existing] })
      .mockResolvedValueOnce({ message: 'ok', data: connected })
      .mockResolvedValueOnce({ message: 'ok', data: updatedConnected })
      .mockResolvedValueOnce({ message: 'ok' });

    const { fetchTrustedCollas, connectTrustedColla, unlinkTrustedColla, trustedCollas } = useTrustedCollas();
    await fetchTrustedCollas();

    const returned = await connectTrustedColla('colla-alfa.cat', 'K7M-4PX');
    expect(mockApiFetch).toHaveBeenLastCalledWith('/api/admin/trusted-collas/connect', {
      method: 'POST',
      body: JSON.stringify({ api_url: 'colla-alfa.cat', code: 'K7M-4PX' }),
    });
    expect(returned).toEqual(connected);
    expect(trustedCollas.value.map((c) => c.name)).toEqual(['Colla Alfa', 'Colla Beta']);

    // Reconnecting same ID replaces existing entry rather than duplicating
    await connectTrustedColla('colla-alfa.cat', 'K7M-4PX');
    expect(trustedCollas.value.map((c) => c.name)).toEqual(['Colla Alfa Renovada', 'Colla Beta']);

    await unlinkTrustedColla(3);
    expect(mockApiFetch).toHaveBeenLastCalledWith('/api/admin/trusted-collas/3', { method: 'DELETE' });
    expect(trustedCollas.value.map((c) => c.id)).toEqual([1]);
  });

  it('refreshes trusted collas, toggles setting, generates invitation, and previews remote colla', async () => {
    mockApiFetch
      .mockResolvedValueOnce({
        data: [
          makeColla({ id: 2, name: 'Colla Segona' }),
          makeColla({ id: 1, name: 'Colla Primera' }),
        ],
      })
      .mockResolvedValueOnce({ message: 'ok', data: { colla_links_enabled: false } })
      .mockResolvedValueOnce({
        message: 'ok',
        data: {
          code: 'K7M4PX',
          formatted_code: 'K7M-4PX',
          expires_at: '2026-12-24T18:00:00Z',
          api_url: 'https://local.cat',
        },
      })
      .mockResolvedValueOnce({
        data: { name: 'Colla Remota', api_url: 'https://remota.cat', logo_url: null, primary_color: '#112233' },
      });

    const {
      refreshTrustedCollas,
      updateCollaLinksEnabled,
      generateInvitation,
      previewTrustedColla,
      trustedCollas,
      collaLinksEnabled,
      sendableCollas,
    } = useTrustedCollas();

    const refreshed = await refreshTrustedCollas();
    expect(mockApiFetch).toHaveBeenLastCalledWith('/api/admin/trusted-collas/refresh', { method: 'POST' });
    expect(refreshed.map((c) => c.name)).toEqual(['Colla Primera', 'Colla Segona']);
    expect(trustedCollas.value.map((c) => c.name)).toEqual(['Colla Primera', 'Colla Segona']);

    const enabled = await updateCollaLinksEnabled(false);
    expect(mockApiFetch).toHaveBeenLastCalledWith('/api/admin/trusted-collas/settings', {
      method: 'PUT',
      body: JSON.stringify({ colla_links_enabled: false }),
    });
    expect(enabled).toBe(false);
    expect(collaLinksEnabled.value).toBe(false);
    expect(sendableCollas.value).toEqual([]);

    const invitation = await generateInvitation();
    expect(mockApiFetch).toHaveBeenLastCalledWith('/api/admin/trusted-collas/invitations', { method: 'POST' });
    expect(invitation.formatted_code).toBe('K7M-4PX');

    const preview = await previewTrustedColla('https://remota.cat');
    expect(mockApiFetch).toHaveBeenLastCalledWith('/api/admin/trusted-collas/preview', {
      method: 'POST',
      body: JSON.stringify({ api_url: 'https://remota.cat' }),
    });
    expect(preview.name).toBe('Colla Remota');
  });
});
