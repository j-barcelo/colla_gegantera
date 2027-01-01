import { Preferences } from '@capacitor/preferences';
import {
  getApiBaseUrl,
  getCachedBranding,
  getStoredLocaleState,
  getStoredToken,
  setCachedBranding,
  setStoredApiBaseUrl,
  setStoredLocaleState,
  setStoredToken,
} from '@shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initAppStorage } from '@/core/services/storage';

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: vi.fn(),
    set: vi.fn(),
    remove: vi.fn(),
  },
}));

describe('storage.ts service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('initializes app storage from preferences when stored values exist', async () => {
    vi.mocked(Preferences.get).mockImplementation(async ({ key }) => {
      if (key === 'colla_auth_token') return { value: 'saved-token' };
      if (key === 'colla_api_url') return { value: 'https://saved-api.cat' };
      if (key === 'colla_branding') {
        return {
          value: JSON.stringify({
            colla_name: 'Gegants Offline',
            primary_color: '#15803d',
            logo_url: '/storage/branding/offline.png',
          }),
        };
      }
      if (key === 'colla_i18n') {
        return {
          value: JSON.stringify({
            userLocale: 'es',
            cached: {
              code: 'es',
              name: 'Español',
              version: 'v12345678901',
              messages: { common: { save: 'Guardar' } },
            },
          }),
        };
      }
      return { value: null };
    });

    await initAppStorage();

    expect(getStoredToken()).toBe('saved-token');
    expect(getApiBaseUrl()).toBe('https://saved-api.cat');
    expect(getStoredLocaleState()).toEqual({
      userLocale: 'es',
      cached: {
        code: 'es',
        name: 'Español',
        version: 'v12345678901',
        messages: { common: { save: 'Guardar' } },
      },
    });
    expect(getCachedBranding()).toEqual({
      colla_name: 'Gegants Offline',
      primary_color: '#15803d',
      logo_url: '/storage/branding/offline.png',
      tokens: {
        '--cl-primary': '#15803d',
      },
    });
  });

  it('syncs token changes back to preferences', async () => {
    await initAppStorage();

    setStoredToken('new-token-123');
    expect(Preferences.set).toHaveBeenCalledWith({
      key: 'colla_auth_token',
      value: 'new-token-123',
    });

    setStoredToken('');
  });

  it('syncs api url changes to preferences', async () => {
    await initAppStorage();

    setStoredApiBaseUrl('https://colla.cat/api');
    expect(Preferences.set).toHaveBeenCalledWith({
      key: 'colla_api_url',
      value: 'https://colla.cat/api',
    });

    setStoredApiBaseUrl(null);
    expect(Preferences.remove).toHaveBeenCalledWith({
      key: 'colla_api_url',
    });
  });

  it('syncs branding changes back to preferences and removes when cleared', async () => {
    await initAppStorage();

    setCachedBranding({
      colla_name: 'Gegants Persisted',
      primary_color: '#7E22CE',
      logo_url: null,
    });
    expect(Preferences.set).toHaveBeenCalledWith({
      key: 'colla_branding',
      value: JSON.stringify({
        colla_name: 'Gegants Persisted',
        primary_color: '#7e22ce',
        logo_url: null,
        tokens: {
          '--cl-primary': '#7e22ce',
        },
      }),
    });

    setCachedBranding(null);
    expect(Preferences.remove).toHaveBeenCalledWith({
      key: 'colla_branding',
    });
  });

  it('syncs locale state changes back to preferences and removes when cleared', async () => {
    await initAppStorage();

    setStoredLocaleState({ userLocale: 'en', cached: null });
    expect(Preferences.set).toHaveBeenCalledWith({
      key: 'colla_i18n',
      value: JSON.stringify({ userLocale: 'en', cached: null }),
    });

    setStoredLocaleState({ userLocale: null, cached: null });
    expect(Preferences.remove).toHaveBeenCalledWith({
      key: 'colla_i18n',
    });
  });
});
