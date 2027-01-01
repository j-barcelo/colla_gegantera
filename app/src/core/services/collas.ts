import { getApiBaseUrl, setStoredApiBaseUrl } from '@shared/core/utils/api';
import { useBranding } from '@shared/modules/branding/composables/useBranding';
import type { BrandingConfig } from '@shared/modules/branding/types/branding';
import { useLocales } from '@shared/modules/i18n/composables/useLocales';
import { computed, ref, watch } from 'vue';

export interface SavedColla {
  url: string;
  name: string;
  logo_url?: string | null;
  primary_color?: string;
}

export interface CollasSyncAdapter {
  onCollasChange?: (serializedCollas: string | null) => void | Promise<void>;
}

const SAVED_COLLAS_KEY = 'colla_saved_collas';
const REFRESH_COOLDOWN_MS = 5 * 60 * 1000;

let collasSyncAdapter: CollasSyncAdapter | null = null;
let lastRefreshAt = 0;
let refreshInFlight: Promise<void> | null = null;

function isValidSavedColla(item: unknown): item is SavedColla {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as SavedColla;
  return typeof candidate.url === 'string' && typeof candidate.name === 'string';
}

function readSavedCollasFromStorage(): SavedColla[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = localStorage.getItem(SAVED_COLLAS_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isValidSavedColla) : [];
  } catch {
    return [];
  }
}

const savedCollasRef = ref<SavedColla[]>(readSavedCollasFromStorage());
const activeCollaUrlRef = ref<string>(getApiBaseUrl());

const { branding: activeBrandingRef } = useBranding();

function buildUpdatedCollaEntry(current: SavedColla, data: BrandingConfig): SavedColla | null {
  const nextName = data.colla_name || current.name;
  const nextLogo = data.logo_url ?? null;
  const nextColor = data.primary_color || current.primary_color;

  const isUnchanged =
    current.name === nextName && (current.logo_url ?? null) === nextLogo && current.primary_color === nextColor;
  if (isUnchanged) return null;

  return {
    ...current,
    name: nextName,
    logo_url: nextLogo,
    primary_color: nextColor,
  };
}

function updateSavedCollaEntry(url: string, data: BrandingConfig): boolean {
  const index = savedCollasRef.value.findIndex((colla) => colla.url === url);
  if (index === -1) return false;

  const updated = buildUpdatedCollaEntry(savedCollasRef.value[index], data);
  if (!updated) return false;

  const nextCollas = [...savedCollasRef.value];
  nextCollas[index] = updated;
  persistSavedCollas(nextCollas);
  return true;
}

watch(activeBrandingRef, (nextBranding) => {
  const activeUrl = activeCollaUrlRef.value || getApiBaseUrl();
  if (!activeUrl) return;
  updateSavedCollaEntry(activeUrl, nextBranding);
});

function persistSavedCollas(collas: SavedColla[]): void {
  savedCollasRef.value = collas;
  const serialized = collas.length > 0 ? JSON.stringify(collas) : null;

  if (typeof window !== 'undefined') {
    if (serialized) {
      localStorage.setItem(SAVED_COLLAS_KEY, serialized);
    } else {
      localStorage.removeItem(SAVED_COLLAS_KEY);
    }
  }

  void collasSyncAdapter?.onCollasChange?.(serialized);
}

export function registerCollasSyncAdapter(adapter: CollasSyncAdapter): void {
  collasSyncAdapter = adapter;
}

export function hydrateSavedCollas(serialized: string | null): void {
  if (!serialized) {
    savedCollasRef.value = [];
    return;
  }

  if (typeof window !== 'undefined') {
    localStorage.setItem(SAVED_COLLAS_KEY, serialized);
  }

  savedCollasRef.value = readSavedCollasFromStorage();
}

export function isGenericCollaMode(): boolean {
  return import.meta.env.MODE === 'capacitor' && !import.meta.env.VITE_API_URL;
}

function cleanCollaPathname(pathname: string): string {
  let cleanPath = pathname;
  while (cleanPath.endsWith('/')) {
    cleanPath = cleanPath.slice(0, -1);
  }
  return cleanPath.toLowerCase().endsWith('/api') ? cleanPath.slice(0, -4) : cleanPath;
}

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

function ensureHttpScheme(trimmedUrl: string): string {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmedUrl) ? trimmedUrl : `https://${trimmedUrl}`;
}

export function normalizeCollaUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(ensureHttpScheme(trimmed));
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) return null;

    return `${parsed.origin}${cleanCollaPathname(parsed.pathname)}`;
  } catch {
    return null;
  }
}

async function fetchCollaBranding(baseUrl: string): Promise<BrandingConfig> {
  const response = await fetch(`${baseUrl}/api/branding`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const payload = (await response.json()) as { data?: BrandingConfig };
  const brandingData = payload?.data;
  if (!brandingData || typeof brandingData.colla_name !== 'string') {
    throw new Error('INVALID_BACKEND');
  }

  return brandingData;
}

async function refreshSingleColla(colla: SavedColla, onActiveUpdated: (data: BrandingConfig) => void): Promise<void> {
  try {
    const brandingData = await fetchCollaBranding(colla.url);
    const changed = updateSavedCollaEntry(colla.url, brandingData);
    if (changed && colla.url === (activeCollaUrlRef.value || getApiBaseUrl())) {
      onActiveUpdated(brandingData);
    }
  } catch {
    // Ignorar silenciosament si una colla concreta no respon
  }
}

function isRefreshCooldownActive(force: boolean): boolean {
  return !force && lastRefreshAt > 0 && Date.now() - lastRefreshAt < REFRESH_COOLDOWN_MS;
}

function upsertSavedCollaEntry(newColla: SavedColla): void {
  const existingIndex = savedCollasRef.value.findIndex((colla) => colla.url === newColla.url);
  const nextCollas = [...savedCollasRef.value];
  if (existingIndex >= 0) {
    nextCollas[existingIndex] = newColla;
  } else {
    nextCollas.push(newColla);
  }
  persistSavedCollas(nextCollas);
}

export function resetSavedCollasState(): void {
  savedCollasRef.value = readSavedCollasFromStorage();
  activeCollaUrlRef.value = getApiBaseUrl();
  lastRefreshAt = 0;
  refreshInFlight = null;
}

export function useSavedCollas() {
  const { setBranding, fetchBranding, resetBranding } = useBranding();
  const { clearLocaleCache, fetchLocalesConfig } = useLocales();

  const savedCollas = computed(() => savedCollasRef.value);
  const activeCollaUrl = computed(() => activeCollaUrlRef.value || getApiBaseUrl());
  const activeColla = computed(
    () => savedCollasRef.value.find((colla) => colla.url === activeCollaUrl.value) ?? null,
  );

  const selectColla = (url: string): void => {
    const target = savedCollasRef.value.find((colla) => colla.url === url);
    if (!target) return;

    setStoredApiBaseUrl(target.url);
    activeCollaUrlRef.value = target.url;
    setBranding({
      colla_name: target.name,
      logo_url: target.logo_url ?? null,
      primary_color: target.primary_color,
    });
    clearLocaleCache();
    void fetchBranding();
    void fetchLocalesConfig();
  };

  const connectAndSaveColla = async (rawUrl: string): Promise<SavedColla> => {
    const normalizedUrl = normalizeCollaUrl(rawUrl);
    if (!normalizedUrl) {
      throw new Error('INVALID_URL');
    }

    const brandingData = await fetchCollaBranding(normalizedUrl);
    const newColla: SavedColla = {
      url: normalizedUrl,
      name: brandingData.colla_name || new URL(normalizedUrl).hostname,
      logo_url: brandingData.logo_url ?? null,
      primary_color: brandingData.primary_color,
    };

    upsertSavedCollaEntry(newColla);
    setStoredApiBaseUrl(normalizedUrl);
    activeCollaUrlRef.value = normalizedUrl;
    setBranding(brandingData);
    clearLocaleCache();
    void fetchLocalesConfig();

    return newColla;
  };

  const removeColla = (url: string): boolean => {
    const nextCollas = savedCollasRef.value.filter((colla) => colla.url !== url);
    persistSavedCollas(nextCollas);

    if (activeCollaUrlRef.value === url || getApiBaseUrl() === url) {
      const fallback = nextCollas[0];
      if (fallback) {
        selectColla(fallback.url);
        return true;
      }

      setStoredApiBaseUrl(null);
      activeCollaUrlRef.value = '';
      resetBranding();
      clearLocaleCache();
      return false;
    }

    return nextCollas.length > 0;
  };

  const refreshSavedCollas = async (force = false): Promise<void> => {
    const snapshot = [...savedCollasRef.value];
    if (snapshot.length === 0 || isRefreshCooldownActive(force)) return;
    if (refreshInFlight !== null) return refreshInFlight;

    refreshInFlight = Promise.allSettled(snapshot.map((colla) => refreshSingleColla(colla, setBranding)))
      .then(() => {
        lastRefreshAt = Date.now();
      })
      .finally(() => {
        refreshInFlight = null;
      });

    return refreshInFlight;
  };

  return {
    savedCollas,
    activeCollaUrl,
    activeColla,
    selectColla,
    connectAndSaveColla,
    removeColla,
    refreshSavedCollas,
  };
}
