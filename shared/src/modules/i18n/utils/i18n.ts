import type { CachedLocaleEntry, LocaleMessages, StoredLocaleState } from '../types/i18n';

export const DEFAULT_LOCALE_CODE = 'ca';
export const LOCALE_STORAGE_KEY = 'colla_i18n';

const LOCALE_CODE_REGEX = /^[a-z]{2}(?:-[a-z]{2})?$/;

export interface LocaleSyncAdapter {
  onLocaleStateChange?: (serializedState: string | null) => void | Promise<void>;
}

let localeSyncAdapter: LocaleSyncAdapter | null = null;

export function registerLocaleSyncAdapter(adapter: LocaleSyncAdapter | null): void {
  localeSyncAdapter = adapter;
}

export function isValidLocaleCode(value: unknown): value is string {
  return typeof value === 'string' && LOCALE_CODE_REGEX.test(value.trim());
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function deepMergeMessages(base: LocaleMessages, override: LocaleMessages): LocaleMessages {
  const result: LocaleMessages = {};

  for (const [key, value] of Object.entries(base)) {
    result[key] = isPlainObject(value) ? deepMergeMessages(value, {}) : value;
  }

  for (const [key, value] of Object.entries(override)) {
    const existing = result[key];
    if (isPlainObject(existing) && isPlainObject(value)) {
      result[key] = deepMergeMessages(existing, value);
    } else if (isPlainObject(value)) {
      result[key] = deepMergeMessages(value, {});
    } else {
      result[key] = value;
    }
  }

  return result;
}

function parseCachedEntry(value: unknown): CachedLocaleEntry | null {
  if (!isPlainObject(value)) return null;

  const isValid =
    isValidLocaleCode(value.code) &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    typeof value.version === 'string' &&
    value.version.trim().length > 0 &&
    isPlainObject(value.messages);

  if (!isValid) return null;

  return {
    code: (value.code as string).trim(),
    name: (value.name as string).trim(),
    version: (value.version as string).trim(),
    messages: value.messages as LocaleMessages,
  };
}

export function parseStoredLocaleState(raw: string | null | undefined): StoredLocaleState {
  if (!raw) return { userLocale: null, cached: null };

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return { userLocale: null, cached: null };

    return {
      userLocale: isValidLocaleCode(parsed.userLocale) ? parsed.userLocale.trim() : null,
      cached: parseCachedEntry(parsed.cached),
    };
  } catch {
    return { userLocale: null, cached: null };
  }
}

function persistRawState(serialized: string | null, syncNative: boolean): void {
  if (typeof window !== 'undefined') {
    try {
      if (serialized) {
        localStorage.setItem(LOCALE_STORAGE_KEY, serialized);
      } else {
        localStorage.removeItem(LOCALE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }

  if (syncNative) {
    void localeSyncAdapter?.onLocaleStateChange?.(serialized);
  }
}

export function getStoredLocaleState(): StoredLocaleState {
  if (typeof window === 'undefined') return { userLocale: null, cached: null };

  try {
    return parseStoredLocaleState(localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return { userLocale: null, cached: null };
  }
}

export function setStoredLocaleState(patch: Partial<StoredLocaleState>, syncNative: boolean = true): StoredLocaleState {
  const current = getStoredLocaleState();
  let nextUserLocale = current.userLocale;
  if (patch.userLocale !== undefined) {
    nextUserLocale = isValidLocaleCode(patch.userLocale) ? patch.userLocale.trim() : null;
  }

  const next: StoredLocaleState = {
    userLocale: nextUserLocale,
    cached: patch.cached === undefined ? current.cached : parseCachedEntry(patch.cached),
  };

  const serialized = next.userLocale !== null || next.cached !== null ? JSON.stringify(next) : null;
  persistRawState(serialized, syncNative);

  return next;
}

export function restoreStoredLocaleState(serialized: string | null): StoredLocaleState {
  const parsed = parseStoredLocaleState(serialized);
  const nextSerialized = parsed.userLocale !== null || parsed.cached !== null ? JSON.stringify(parsed) : null;
  persistRawState(nextSerialized, false);
  return parsed;
}
