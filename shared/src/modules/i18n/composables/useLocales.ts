import { computed, ref } from 'vue';
import { apiFetch, setApiLocale } from '../../../core/utils/api';
import { applyI18nLocale, t } from '../instance';
import type {
  CachedLocaleEntry,
  LocaleBundleResponse,
  LocaleInfo,
  LocaleMessages,
  LocalesConfigResponse,
} from '../types/i18n';
import { DEFAULT_LOCALE_CODE, getStoredLocaleState, isValidLocaleCode, setStoredLocaleState } from '../utils/i18n';

const FALLBACK_LOCALE_INFO: LocaleInfo = {
  code: DEFAULT_LOCALE_CODE,
  name: 'Català',
  version: '',
};

const availableLocales = ref<LocaleInfo[]>([{ ...FALLBACK_LOCALE_INFO }]);
const defaultLocale = ref<string>(DEFAULT_LOCALE_CODE);
const userLocale = ref<string | null>(getStoredLocaleState().userLocale);
const currentLocale = ref<string>(userLocale.value ?? DEFAULT_LOCALE_CODE);
const isLoadingLocales = ref<boolean>(false);
const localesError = ref<string | null>(null);

function applyLocale(code: string, bundleMessages?: LocaleMessages | null): void {
  if (!isValidLocaleCode(code)) return;

  currentLocale.value = code;
  setApiLocale(code);
  applyI18nLocale(code, bundleMessages ?? null);

  if (typeof document !== 'undefined') {
    document.documentElement.lang = code;
  }
}

function hydrateLocales(): string {
  const { userLocale: stored, cached } = getStoredLocaleState();

  if (cached) {
    const list: LocaleInfo[] = [{ code: cached.code, name: cached.name, version: cached.version }];
    if (cached.code !== DEFAULT_LOCALE_CODE) {
      list.unshift({ ...FALLBACK_LOCALE_INFO });
    }
    availableLocales.value = list;
  }

  userLocale.value = stored;
  const target = stored ?? cached?.code ?? DEFAULT_LOCALE_CODE;
  const cachedMessages = cached?.code === target ? cached.messages : null;

  applyLocale(target, cachedMessages);
  return target;
}

function applyFallbackIfAvailable(code: string, cached: CachedLocaleEntry | null): boolean {
  if (cached?.code === code) {
    applyLocale(code, cached.messages);
    return true;
  }

  if (code === DEFAULT_LOCALE_CODE) {
    applyLocale(DEFAULT_LOCALE_CODE, null);
    return true;
  }

  return false;
}

async function ensureLocaleLoaded(code: string, expectedVersion?: string): Promise<void> {
  const { cached } = getStoredLocaleState();

  if (expectedVersion && cached?.code === code && cached.version === expectedVersion) {
    applyLocale(code, cached.messages);
    return;
  }

  const query = expectedVersion ? `?v=${encodeURIComponent(expectedVersion)}` : '';

  try {
    const bundle = await apiFetch<LocaleBundleResponse>(`/api/locales/${encodeURIComponent(code)}${query}`);
    const isValidBundle =
      isValidLocaleCode(bundle?.code) && Boolean(bundle?.messages) && typeof bundle?.messages === 'object';
    if (!isValidBundle) {
      applyFallbackIfAvailable(code, cached);
      return;
    }

    setStoredLocaleState({
      cached: {
        code: bundle.code,
        name: bundle.name,
        version: bundle.version,
        messages: bundle.messages,
      },
    });
    applyLocale(bundle.code, bundle.messages);
  } catch (err: unknown) {
    if (applyFallbackIfAvailable(code, cached)) return;
    throw err;
  }
}

function resolveTargetLocale(preferred: string | null, fallback: string): string {
  const activeCodes = new Set(availableLocales.value.map((item) => item.code));
  if (preferred && activeCodes.has(preferred)) return preferred;
  if (activeCodes.has(fallback)) return fallback;
  return DEFAULT_LOCALE_CODE;
}

async function fetchLocalesConfig(): Promise<LocalesConfigResponse | null> {
  isLoadingLocales.value = true;
  localesError.value = null;

  try {
    const response = await apiFetch<LocalesConfigResponse>('/api/locales');

    if (!response || !Array.isArray(response.locales) || response.locales.length === 0) {
      return null;
    }

    availableLocales.value = response.locales;

    const serverDefault = isValidLocaleCode(response.default_locale) ? response.default_locale : DEFAULT_LOCALE_CODE;
    defaultLocale.value = serverDefault;

    const { userLocale: stored } = getStoredLocaleState();
    userLocale.value = stored;
    const targetCode = resolveTargetLocale(stored, serverDefault);
    const targetInfo = availableLocales.value.find((item) => item.code === targetCode);

    await ensureLocaleLoaded(targetCode, targetInfo?.version);

    return response;
  } catch (err: unknown) {
    localesError.value = err instanceof Error ? err.message : t('feedback.localeFetchError');
    return null;
  } finally {
    isLoadingLocales.value = false;
  }
}

async function setLocale(code: string | null): Promise<void> {
  if (code !== null && !isValidLocaleCode(code)) return;

  isLoadingLocales.value = true;
  localesError.value = null;

  try {
    const targetCode = code ?? resolveTargetLocale(null, defaultLocale.value);
    const info = availableLocales.value.find((item) => item.code === targetCode);

    await ensureLocaleLoaded(targetCode, info?.version);

    setStoredLocaleState({ userLocale: code });
    userLocale.value = code;
  } catch (err: unknown) {
    localesError.value = err instanceof Error ? err.message : t('feedback.localeFetchError');
    throw err;
  } finally {
    isLoadingLocales.value = false;
  }
}

async function updateDefaultLocale(code: string): Promise<string> {
  if (!isValidLocaleCode(code)) {
    throw new Error(t('feedback.localeUpdateError'));
  }

  isLoadingLocales.value = true;
  localesError.value = null;

  try {
    const response = await apiFetch<{ message: string; data: { default_locale: string } }>('/api/admin/locale', {
      method: 'PUT',
      body: JSON.stringify({ locale: code }),
    });

    const nextDefault = response.data.default_locale;
    defaultLocale.value = nextDefault;

    if (!getStoredLocaleState().userLocale) {
      const info = availableLocales.value.find((item) => item.code === nextDefault);
      await ensureLocaleLoaded(nextDefault, info?.version);
    }

    return nextDefault;
  } catch (err: unknown) {
    localesError.value = err instanceof Error ? err.message : t('feedback.localeUpdateError');
    throw err;
  } finally {
    isLoadingLocales.value = false;
  }
}

function clearLocaleCache(): void {
  const next = setStoredLocaleState({ cached: null });
  availableLocales.value = [{ ...FALLBACK_LOCALE_INFO }];
  defaultLocale.value = DEFAULT_LOCALE_CODE;
  userLocale.value = next.userLocale;
  localesError.value = null;
  applyLocale(DEFAULT_LOCALE_CODE, null);
}

export function useLocales() {
  return {
    availableLocales: computed(() => availableLocales.value),
    defaultLocale: computed(() => defaultLocale.value),
    userLocale: computed(() => userLocale.value),
    currentLocale: computed(() => currentLocale.value),
    isLoading: computed(() => isLoadingLocales.value),
    error: computed(() => localesError.value),
    hydrateLocales,
    fetchLocalesConfig,
    setLocale,
    updateDefaultLocale,
    clearLocaleCache,
  };
}
