import { createI18n } from 'vue-i18n';
import { shared as defaultSharedMessages } from '../../../../backend/lang/locales/ca.json';
import type { LocaleMessages } from './types/i18n';
import { DEFAULT_LOCALE_CODE, deepMergeMessages } from './utils/i18n';

export { defaultSharedMessages };

let baseFallbackMessages: LocaleMessages = defaultSharedMessages;

export const i18n = createI18n<[LocaleMessages], string, false>({
  legacy: false,
  locale: DEFAULT_LOCALE_CODE,
  fallbackLocale: DEFAULT_LOCALE_CODE,
  messages: { ca: baseFallbackMessages },
});

export const locale = i18n.global.locale;

/**
 * Extend the base offline fallback messages (e.g. app/ registers defaultAppMessages without coupling shared/ or web/ to app/).
 */
export function registerBaseLocaleMessages(extraMessages: LocaleMessages): void {
  baseFallbackMessages = deepMergeMessages(baseFallbackMessages, extraMessages);
  const currentDefault = i18n.global.getLocaleMessage(DEFAULT_LOCALE_CODE);
  i18n.global.setLocaleMessage(DEFAULT_LOCALE_CODE, deepMergeMessages(baseFallbackMessages, currentDefault));
}

/**
 * Apply an active locale and optional bundle messages directly to the shared vue-i18n instance.
 */
export function applyI18nLocale(code: string, messages?: LocaleMessages | null): void {
  if (code === DEFAULT_LOCALE_CODE) {
    i18n.global.setLocaleMessage(
      DEFAULT_LOCALE_CODE,
      messages ? deepMergeMessages(baseFallbackMessages, messages) : baseFallbackMessages,
    );
  } else if (messages && Object.keys(messages).length > 0) {
    i18n.global.setLocaleMessage(code, messages);
  }

  i18n.global.locale.value = code;
}

/**
 * Unified translation helper backed by the shared vue-i18n instance (reactive in templates/computed and usable in plain TS).
 */
export function t(key: string, params?: Record<string, unknown>): string {
  return params ? i18n.global.t(key, params) : i18n.global.t(key);
}
