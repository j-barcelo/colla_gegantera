import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLocales } from '../../../../src/modules/i18n/composables/useLocales';
import { locale, t } from '../../../../src/modules/i18n/instance';
import {
  deepMergeMessages,
  getStoredLocaleState,
  LOCALE_STORAGE_KEY,
  parseStoredLocaleState,
  setStoredLocaleState,
} from '../../../../src/modules/i18n/utils/i18n';

describe('shared i18n module', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    useLocales().clearLocaleCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    useLocales().clearLocaleCache();
    localStorage.clear();
  });

  describe('deepMergeMessages', () => {
    it('recursively merges nested objects without mutating inputs', () => {
      const base = {
        common: { save: 'Desar', cancel: 'Cancel·lar' },
        nested: { a: { x: '1', y: '2' } },
      };
      const override = {
        common: { save: 'Guardar' },
        nested: { a: { y: '20', z: '30' } },
      };

      const merged = deepMergeMessages(base, override);

      expect(merged).toEqual({
        common: { save: 'Guardar', cancel: 'Cancel·lar' },
        nested: { a: { x: '1', y: '20', z: '30' } },
      });
      expect(base.common.save).toBe('Desar');
      expect(override.common).toEqual({ save: 'Guardar' });
    });
  });

  describe('parseStoredLocaleState', () => {
    it('parses a valid locale state and safely normalizes malformed payloads', () => {
      expect(parseStoredLocaleState('not-json')).toEqual({ userLocale: null, cached: null });
      expect(parseStoredLocaleState(null)).toEqual({ userLocale: null, cached: null });
      expect(
        parseStoredLocaleState(
          JSON.stringify({
            userLocale: 'bad_code',
            cached: { code: 'bad_code', name: 'Bad', version: '1', messages: {} },
          }),
        ),
      ).toEqual({ userLocale: null, cached: null });

      const parsed = parseStoredLocaleState(
        JSON.stringify({
          userLocale: 'es',
          cached: {
            code: 'es',
            name: 'Español',
            version: 'abc123456789',
            messages: { common: { save: 'Guardar' } },
          },
        }),
      );

      expect(parsed).toEqual({
        userLocale: 'es',
        cached: {
          code: 'es',
          name: 'Español',
          version: 'abc123456789',
          messages: { common: { save: 'Guardar' } },
        },
      });
    });
  });

  describe('useLocales conditional download, offline persistence and clearLocaleCache', () => {
    it('skips downloading /api/locales/{code} when cached version matches server version', async () => {
      setStoredLocaleState(
        {
          userLocale: 'es',
          cached: {
            code: 'es',
            name: 'Español',
            version: 'v11111111111',
            messages: { common: { save: 'Guardar desde caché' }, feedback: { genericError: 'Error caché.' } },
          },
        },
        false,
      );

      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            default_locale: 'ca',
            locales: [
              { code: 'ca', name: 'Català', version: 'v00000000000' },
              { code: 'es', name: 'Español', version: 'v11111111111' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

      const { fetchLocalesConfig, currentLocale } = useLocales();
      await fetchLocalesConfig();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toContain('/api/locales');
      expect(currentLocale.value).toBe('es');
      expect(locale.value).toBe('es');
      expect(t('common.save')).toBe('Guardar desde caché');
      expect(t('feedback.genericError')).toBe('Error caché.');
    });

    it('downloads /api/locales/{code}?v={version} and replaces cached entry when version changes', async () => {
      setStoredLocaleState(
        {
          userLocale: 'es',
          cached: {
            code: 'es',
            name: 'Español',
            version: 'v11111111111',
            messages: { common: { save: 'Antiguo' } },
          },
        },
        false,
      );

      fetchMock
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              default_locale: 'ca',
              locales: [
                { code: 'ca', name: 'Català', version: 'v00000000000' },
                { code: 'es', name: 'Español', version: 'v22222222222' },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              code: 'es',
              name: 'Español',
              version: 'v22222222222',
              messages: { common: { save: 'Guardar actualizado' } },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );

      const { fetchLocalesConfig } = useLocales();
      await fetchLocalesConfig();

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1][0]).toContain('/api/locales/es?v=v22222222222');
      expect(t('common.save')).toBe('Guardar actualizado');
      expect(getStoredLocaleState().cached?.version).toBe('v22222222222');
    });

    it('hydrates cached active locale offline without network requests', () => {
      localStorage.setItem(
        LOCALE_STORAGE_KEY,
        JSON.stringify({
          userLocale: 'en',
          cached: {
            code: 'en',
            name: 'English',
            version: 'en1234567890',
            messages: { common: { save: 'Save offline' } },
          },
        }),
      );

      const { hydrateLocales, currentLocale } = useLocales();
      hydrateLocales();

      expect(fetchMock).not.toHaveBeenCalled();
      expect(currentLocale.value).toBe('en');
      expect(locale.value).toBe('en');
      expect(t('common.save')).toBe('Save offline');
    });

    it('clearLocaleCache clears cached override, preserves userLocale and returns to base ca fallback', () => {
      setStoredLocaleState(
        {
          userLocale: 'ca',
          cached: {
            code: 'ca',
            name: 'Català',
            version: 'override1234',
            messages: { common: { save: 'Desar personalitzat' } },
          },
        },
        false,
      );

      const { hydrateLocales, clearLocaleCache, currentLocale, userLocale } = useLocales();
      hydrateLocales();
      expect(t('common.save')).toBe('Desar personalitzat');

      clearLocaleCache();

      expect(getStoredLocaleState()).toEqual({ userLocale: 'ca', cached: null });
      expect(userLocale.value).toBe('ca');
      expect(currentLocale.value).toBe('ca');
      expect(locale.value).toBe('ca');
      expect(t('common.save')).toBe('Desar');
    });

    it('setLocale(null) clears user override and reverts to colla default locale', async () => {
      fetchMock
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              default_locale: 'es',
              locales: [
                { code: 'ca', name: 'Català', version: 'vca000000000' },
                { code: 'es', name: 'Español', version: 'ves000000000' },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              code: 'es',
              name: 'Español',
              version: 'ves000000000',
              messages: { common: { save: 'Guardar' } },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              code: 'ca',
              name: 'Català',
              version: 'vca000000000',
              messages: { common: { save: 'Desar' } },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              code: 'es',
              name: 'Español',
              version: 'ves000000000',
              messages: { common: { save: 'Guardar' } },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );

      const { fetchLocalesConfig, setLocale, userLocale, currentLocale, defaultLocale } = useLocales();
      await fetchLocalesConfig();

      expect(defaultLocale.value).toBe('es');
      expect(userLocale.value).toBeNull();
      expect(currentLocale.value).toBe('es');

      await setLocale('ca');
      expect(userLocale.value).toBe('ca');
      expect(getStoredLocaleState().userLocale).toBe('ca');
      expect(currentLocale.value).toBe('ca');

      await setLocale(null);
      expect(userLocale.value).toBeNull();
      expect(getStoredLocaleState().userLocale).toBeNull();
      expect(currentLocale.value).toBe('es');
      expect(t('common.save')).toBe('Guardar');
    });

    it('keeps userLocale and storage unchanged when setLocale fails to fetch the bundle', async () => {
      fetchMock.mockRejectedValueOnce(new Error('Network offline'));

      const { setLocale, userLocale, currentLocale } = useLocales();

      await expect(setLocale('en')).rejects.toThrow('Network offline');

      expect(userLocale.value).toBeNull();
      expect(getStoredLocaleState().userLocale).toBeNull();
      expect(currentLocale.value).toBe('ca');
    });
  });
});
