export type LocaleMessages = Record<string, unknown>;

export interface LocaleInfo {
  code: string;
  name: string;
  version: string;
}

export interface LocalesConfigResponse {
  default_locale: string;
  locales: LocaleInfo[];
}

export interface LocaleBundleResponse extends LocaleInfo {
  messages: LocaleMessages;
}

export type CachedLocaleEntry = LocaleBundleResponse;

export interface StoredLocaleState {
  userLocale: string | null;
  cached: CachedLocaleEntry | null;
}
