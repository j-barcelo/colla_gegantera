import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiModule from '../../utils/api';
import { DEFAULT_BRANDING } from '../../utils/branding';
import { useBranding } from '../useBranding';

vi.mock('../../utils/api', async () => {
  const actual = await vi.importActual<typeof import('../../utils/api')>('../../utils/api');
  return { ...actual, apiFetch: vi.fn() };
});

describe('useBranding composable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.style.removeProperty('--cl-primary');
    useBranding().resetBranding();
  });

  it('fetches branding via GET /api/branding, caches it, and applies all CSS tokens dynamically', async () => {
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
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
    });

    const { fetchBranding, branding, isLoading, resetBranding } = useBranding();
    const result = await fetchBranding();

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/branding');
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
    expect(document.documentElement.style.getPropertyValue('--cl-secondary')).toBe('');
  });

  it('falls back safely to current/default branding when GET /api/branding fails', async () => {
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('503 Service Unavailable'));

    const { fetchBranding, branding } = useBranding();
    const result = await fetchBranding();

    expect(result).toEqual(DEFAULT_BRANDING);
    expect(branding.value).toEqual(DEFAULT_BRANDING);
    expect(document.documentElement.style.getPropertyValue('--cl-primary')).toBe(DEFAULT_BRANDING.primary_color);
  });

  it('updates branding via PUT /api/admin/branding or POST _method=PUT with logo file', async () => {
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      message: 'Actualitzat',
      data: {
        colla_name: 'Gegants Actualitzats',
        primary_color: '#15803d',
        logo_url: null,
      },
    });

    const { updateBranding, branding } = useBranding();
    await updateBranding({
      colla_name: 'Gegants Actualitzats',
      primary_color: '#15803d',
      remove_logo: true,
    });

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

    expect(apiModule.apiFetch).toHaveBeenLastCalledWith(
      '/api/admin/branding',
      expect.objectContaining({ method: 'POST', body: expect.any(FormData) }),
    );
    expect(branding.value.logo_url).toBe('/storage/branding/logo.png');
  });
});
