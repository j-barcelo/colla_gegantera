import { useBranding } from '@shared';
import { getApiBaseUrl } from '@shared/core/utils/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  hydrateSavedCollas,
  normalizeCollaUrl,
  resetSavedCollasState,
  useSavedCollas,
} from '@/core/services/collas';

describe('collas service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useBranding().resetBranding();
    resetSavedCollasState();
  });

  it('normalizes valid colla URLs and strips trailing slashes and /api', () => {
    expect(normalizeCollaUrl('gegants.cat')).toBe('https://gegants.cat');
    expect(normalizeCollaUrl('https://gegants.cat///')).toBe('https://gegants.cat');
    expect(normalizeCollaUrl('https://gegants.cat/api/')).toBe('https://gegants.cat');
    expect(normalizeCollaUrl('http://127.0.0.1:8000/subpath/api')).toBe('http://127.0.0.1:8000/subpath');
    expect(normalizeCollaUrl('')).toBeNull();
    expect(normalizeCollaUrl('ftp://gegants.cat')).toBeNull();
  });

  it('connects to a backend, saves the colla locally, and applies branding', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          colla_name: 'Gegants de Prova',
          primary_color: '#16a34a',
          logo_url: '/storage/branding/logo.webp',
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { connectAndSaveColla, savedCollas, activeCollaUrl } = useSavedCollas();
    const saved = await connectAndSaveColla('gegants.cat/api');

    expect(fetchMock).toHaveBeenCalledWith('https://gegants.cat/api/branding', {
      headers: { Accept: 'application/json' },
    });
    expect(saved.url).toBe('https://gegants.cat');
    expect(saved.name).toBe('Gegants de Prova');
    expect(savedCollas.value).toHaveLength(1);
    expect(activeCollaUrl.value).toBe('https://gegants.cat');
    expect(getApiBaseUrl()).toBe('https://gegants.cat');
    expect(useBranding().branding.value.colla_name).toBe('Gegants de Prova');
  });

  it('switches between saved collas and removes collas with fallback', () => {
    hydrateSavedCollas(
      JSON.stringify([
        { url: 'https://colla-a.cat', name: 'Colla A', primary_color: '#00aae3', logo_url: null },
        { url: 'https://colla-b.cat', name: 'Colla B', primary_color: '#16a34a', logo_url: null },
      ]),
    );
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));

    const { savedCollas, activeCollaUrl, selectColla, removeColla } = useSavedCollas();
    selectColla('https://colla-b.cat');

    expect(activeCollaUrl.value).toBe('https://colla-b.cat');
    expect(useBranding().branding.value.colla_name).toBe('Colla B');

    const hasRemainingAfterFirstRemove = removeColla('https://colla-b.cat');
    expect(hasRemainingAfterFirstRemove).toBe(true);
    expect(savedCollas.value).toHaveLength(1);
    expect(activeCollaUrl.value).toBe('https://colla-a.cat');

    const hasRemainingAfterLastRemove = removeColla('https://colla-a.cat');
    expect(hasRemainingAfterLastRemove).toBe(false);
    expect(savedCollas.value).toHaveLength(0);
    expect(getApiBaseUrl()).toBe('');
  });

  it('refreshes saved collas names and branding from their backends', async () => {
    hydrateSavedCollas(
      JSON.stringify([
        { url: 'https://colla-a.cat', name: 'Colla A Antiga', primary_color: '#7d726e', logo_url: null },
        { url: 'https://colla-b.cat', name: 'Colla B Antiga', primary_color: '#7d726e', logo_url: null },
      ]),
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        if (url === 'https://colla-a.cat/api/branding') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              data: { colla_name: 'Colla A Nova', primary_color: '#0077c9', logo_url: null },
            }),
          };
        }
        throw new Error('Network error');
      }),
    );

    const { savedCollas, refreshSavedCollas } = useSavedCollas();
    await refreshSavedCollas();

    expect(savedCollas.value[0].name).toBe('Colla A Nova');
    expect(savedCollas.value[0].primary_color).toBe('#0077c9');
    expect(savedCollas.value[1].name).toBe('Colla B Antiga');

    const fetchSpy = vi.mocked(fetch);
    const callsAfterFirst = fetchSpy.mock.calls.length;
    await refreshSavedCollas();
    expect(fetchSpy.mock.calls).toHaveLength(callsAfterFirst);
  });
});
