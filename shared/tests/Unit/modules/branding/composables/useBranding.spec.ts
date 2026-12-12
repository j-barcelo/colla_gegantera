import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sharedCa } from '../../../../../src/locales/ca';
import * as apiModule from '../../../../../src/core/utils/api';
import { DEFAULT_BRANDING, setCachedBranding } from '../../../../../src/modules/branding/utils/branding';
import { useBranding } from '../../../../../src/modules/branding/composables/useBranding';

vi.mock('../../../../../src/core/utils/api', async () => {
  const actual = await vi.importActual<typeof import('../../../../core/utils/api')>('../../../../../src/core/utils/api');
  return { ...actual, apiFetch: vi.fn() };
});

describe('useBranding composable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.style.removeProperty('--cl-primary');
    useBranding().resetBranding();
  });

  it('hydrates branding from cache when present and falls back to DEFAULT_BRANDING otherwise', () => {
    const { hydrateBranding, branding } = useBranding();

    setCachedBranding({
      colla_name: 'Colla en Memòria',
      primary_color: '#2563eb',
      logo_url: '/storage/branding/cached.png',
      tokens: { '--cl-primary': '#2563eb' },
    });
    document.documentElement.style.removeProperty('--cl-primary');

    const hydratedCached = hydrateBranding();
    expect(hydratedCached).toEqual({
      colla_name: 'Colla en Memòria',
      primary_color: '#2563eb',
      logo_url: '/storage/branding/cached.png',
      tokens: { '--cl-primary': '#2563eb' },
    });
    expect(branding.value).toEqual(hydratedCached);
    expect(document.documentElement.style.getPropertyValue('--cl-primary')).toBe('#2563eb');
    expect(document.title).toBe('Colla en Memòria');

    localStorage.clear();
    document.documentElement.style.removeProperty('--cl-primary');

    const hydratedDefault = hydrateBranding();
    expect(hydratedDefault).toEqual(DEFAULT_BRANDING);
    expect(branding.value).toEqual(DEFAULT_BRANDING);
    expect(document.documentElement.style.getPropertyValue('--cl-primary')).toBe(DEFAULT_BRANDING.primary_color);
  });

  it('fetches branding via GET /api/branding, caches it, applies CSS tokens, and resets cache cleanly', async () => {
    let loadingDuringRequest = false;
    const { fetchBranding, branding, isLoading, resetBranding } = useBranding();

    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringRequest = isLoading.value;
      return {
        data: {
          colla_name: 'Gegants de Manacor',
          primary_color: '#E11D48',
          logo_url: '/storage/branding/logo.png',
          tokens: {
            '--cl-primary': '#E11D48',
            '--cl-secondary': '#f59e0b',
            '--invalid-unsafe': 'red; color: blue',
          },
        },
      };
    });

    const result = await fetchBranding();

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/branding');
    expect(loadingDuringRequest).toBe(true);
    expect(result).toEqual({
      colla_name: 'Gegants de Manacor',
      primary_color: '#e11d48',
      logo_url: '/storage/branding/logo.png',
      tokens: {
        '--cl-primary': '#e11d48',
        '--cl-secondary': '#f59e0b',
      },
    });
    expect(branding.value).toEqual(result);
    expect(isLoading.value).toBe(false);
    expect(document.documentElement.style.getPropertyValue('--cl-primary')).toBe('#e11d48');
    expect(document.documentElement.style.getPropertyValue('--cl-secondary')).toBe('#f59e0b');
    expect(document.documentElement.style.getPropertyValue('--invalid-unsafe')).toBe('');
    expect(document.title).toBe('Gegants de Manacor');
    expect(localStorage.getItem('colla_branding')).toContain('Gegants de Manacor');

    resetBranding();
    expect(localStorage.getItem('colla_branding')).toBeNull();
    expect(document.documentElement.style.getPropertyValue('--cl-secondary')).toBe('');
  });

  it('falls back safely to current/default branding when GET /api/branding fails', async () => {
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('503 Service Unavailable'));

    const { fetchBranding, branding, isLoading } = useBranding();
    const result = await fetchBranding();

    expect(result).toEqual(DEFAULT_BRANDING);
    expect(branding.value).toEqual(DEFAULT_BRANDING);
    expect(isLoading.value).toBe(false);
    expect(document.documentElement.style.getPropertyValue('--cl-primary')).toBe(DEFAULT_BRANDING.primary_color);
  });

  it('updates branding via PUT JSON or POST FormData with exact fields and tracks loading state', async () => {
    let loadingDuringPut = false;
    const { updateBranding, branding, isLoading, error } = useBranding();

    vi.mocked(apiModule.apiFetch).mockImplementationOnce(async () => {
      loadingDuringPut = isLoading.value;
      return {
        message: 'Actualitzat',
        data: {
          colla_name: 'Gegants Actualitzats',
          primary_color: '#15803d',
          logo_url: null,
        },
      };
    });

    await updateBranding({
      colla_name: 'Gegants Actualitzats',
      primary_color: '#15803d',
      remove_logo: true,
    });

    expect(loadingDuringPut).toBe(true);
    expect(isLoading.value).toBe(false);
    expect(error.value).toBeNull();
    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/admin/branding', {
      method: 'PUT',
      body: JSON.stringify({
        colla_name: 'Gegants Actualitzats',
        primary_color: '#15803d',
        remove_logo: true,
      }),
    });
    expect(branding.value.primary_color).toBe('#15803d');
    expect(document.documentElement.style.getPropertyValue('--cl-primary')).toBe('#15803d');

    const logoFile = new File(['png-bytes'], 'logo.png', { type: 'image/png' });
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      message: 'Actualitzat',
      data: {
        colla_name: 'Gegants Actualitzats',
        primary_color: '#15803d',
        logo_url: '/storage/branding/logo.png',
      },
    });

    await updateBranding({
      colla_name: 'Gegants Actualitzats',
      primary_color: '#15803d',
      colla_logo: logoFile,
    });

    const [endpointWithoutRemove, optionsWithoutRemove] = vi.mocked(apiModule.apiFetch).mock.calls[1];
    expect(endpointWithoutRemove).toBe('/api/admin/branding');
    expect(optionsWithoutRemove?.method).toBe('POST');
    const formWithoutRemove = optionsWithoutRemove?.body as FormData;
    expect(formWithoutRemove).toBeInstanceOf(FormData);
    expect(formWithoutRemove.get('_method')).toBe('PUT');
    expect(formWithoutRemove.get('colla_name')).toBe('Gegants Actualitzats');
    expect(formWithoutRemove.get('primary_color')).toBe('#15803d');
    expect(formWithoutRemove.get('colla_logo')).toBe(logoFile);
    expect(formWithoutRemove.get('remove_logo')).toBeNull();
    expect(branding.value.logo_url).toBe('/storage/branding/logo.png');

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      message: 'Actualitzat',
      data: {
        colla_name: 'Gegants Sense Logo',
        primary_color: '#15803d',
        logo_url: null,
      },
    });

    await updateBranding({
      colla_name: 'Gegants Sense Logo',
      primary_color: '#15803d',
      colla_logo: logoFile,
      remove_logo: true,
    });

    const [, optionsWithRemove] = vi.mocked(apiModule.apiFetch).mock.calls[2];
    const formWithRemove = optionsWithRemove?.body as FormData;
    expect(formWithRemove.get('remove_logo')).toBe('true');
    expect(isLoading.value).toBe(false);
  });

  it('sets brandingError and rethrows when updateBranding fails', async () => {
    const { updateBranding, error, isLoading, resetBranding } = useBranding();

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('Color invàlid'));
    await expect(
      updateBranding({
        colla_name: 'Colla',
        primary_color: '#15803d',
      }),
    ).rejects.toThrow('Color invàlid');
    expect(error.value).toBe('Color invàlid');
    expect(isLoading.value).toBe(false);

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('raw failure');
    await expect(
      updateBranding({
        colla_name: 'Colla',
        primary_color: '#15803d',
      }),
    ).rejects.toBe('raw failure');
    expect(error.value).toBe(sharedCa.feedback.brandingUpdateError);
    expect(isLoading.value).toBe(false);

    resetBranding();
    expect(error.value).toBeNull();
  });
});
