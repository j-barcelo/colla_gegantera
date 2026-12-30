import { syncAuthToken } from '@/modules/auth/composables/useAuth';
import { Preferences } from '@capacitor/preferences';
import {
  LOCALE_STORAGE_KEY,
  registerBrandingSyncAdapter,
  registerLocaleSyncAdapter,
  registerStorageSyncAdapter,
  restoreCachedBranding,
  restoreStoredLocaleState,
  setStoredApiBaseUrl,
  setStoredToken,
} from '@shared';
import { hydrateSavedCollas, registerCollasSyncAdapter } from './collas';

const TOKEN_KEY = 'colla_auth_token';
const API_URL_KEY = 'colla_api_url';
const BRANDING_KEY = 'colla_branding';
const SAVED_COLLAS_KEY = 'colla_saved_collas';

async function syncPreferenceKey(key: string, value: string | null): Promise<void> {
  try {
    if (value) {
      await Preferences.set({ key, value });
    } else {
      await Preferences.remove({ key });
    }
  } catch {
    // Fallback silenciós
  }
}

async function hydrateStorageFromPreferences(): Promise<void> {
  try {
    const [
      { value: token },
      { value: apiUrl },
      { value: brandingJson },
      { value: savedCollasJson },
      { value: localeStateJson },
    ] = await Promise.all([
      Preferences.get({ key: TOKEN_KEY }),
      Preferences.get({ key: API_URL_KEY }),
      Preferences.get({ key: BRANDING_KEY }),
      Preferences.get({ key: SAVED_COLLAS_KEY }),
      Preferences.get({ key: LOCALE_STORAGE_KEY }),
    ]);

    if (token) {
      setStoredToken(token);
      syncAuthToken(token);
    }

    if (apiUrl) setStoredApiBaseUrl(apiUrl);

    if (brandingJson) restoreCachedBranding(brandingJson);

    if (savedCollasJson) hydrateSavedCollas(savedCollasJson);

    if (localeStateJson) restoreStoredLocaleState(localeStateJson);
  } catch {
    // Fallback silenciós si Preferences no està disponible
  }
}

export async function initAppStorage(): Promise<void> {
  await hydrateStorageFromPreferences();

  registerStorageSyncAdapter({
    onTokenChange: (token) => syncPreferenceKey(TOKEN_KEY, token),
    onApiUrlChange: (url) => syncPreferenceKey(API_URL_KEY, url),
  });

  registerBrandingSyncAdapter({
    onBrandingChange: (serializedBranding) => syncPreferenceKey(BRANDING_KEY, serializedBranding),
  });

  registerCollasSyncAdapter({
    onCollasChange: (serializedCollas) => syncPreferenceKey(SAVED_COLLAS_KEY, serializedCollas),
  });

  registerLocaleSyncAdapter({
    onLocaleStateChange: (serializedState) => syncPreferenceKey(LOCALE_STORAGE_KEY, serializedState),
  });
}
