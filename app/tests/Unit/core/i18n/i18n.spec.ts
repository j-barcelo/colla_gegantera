import { defaultAppMessages, i18n, translateRoleLabel } from '@/core/i18n';
import { deepMergeMessages } from '@shared/modules/i18n/utils/i18n';
import { afterEach, describe, expect, it } from 'vitest';
import caJson from '../../../../../backend/lang/locales/ca.json';
import enJson from '../../../../../backend/lang/locales/en.json';
import esJson from '../../../../../backend/lang/locales/es.json';

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];

  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys.push(...collectLeafKeys(value as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }

  return keys.sort();
}

describe('app i18n core', () => {
  afterEach(() => {
    i18n.global.setLocaleMessage('ca', defaultAppMessages);
    i18n.global.locale.value = 'ca';
  });

  describe('translateRoleLabel', () => {
    it('translates canonical roles by slug and normalized label across locales', () => {
      expect(translateRoleLabel('Administració', 'administracio')).toBe('Administració');
      expect(translateRoleLabel('Portadors')).toBe('Portadors');

      i18n.global.setLocaleMessage('es', deepMergeMessages(esJson.shared, esJson.app));
      i18n.global.locale.value = 'es';
      expect(translateRoleLabel('Administració', 'administracio')).toBe('Administración');
      expect(translateRoleLabel('Cap de colla')).toBe('Jefe de colla');
      expect(translateRoleLabel('Xarxes socials', 'xarxes-socials')).toBe('Redes sociales');

      i18n.global.setLocaleMessage('en', deepMergeMessages(enJson.shared, enJson.app));
      i18n.global.locale.value = 'en';
      expect(translateRoleLabel('Administració', 'administracio')).toBe('Administration');
      expect(translateRoleLabel('Músics', 'musics')).toBe('Musicians');
    });

    it('falls back to original label for custom non-canonical roles', () => {
      expect(translateRoleLabel('Comissió de festes', 'comissio-de-festes')).toBe('Comissió de festes');
    });
  });

  describe('JSON locale packs 100% key parity', () => {
    it('maintains 100% key parity between defaultAppMessages, ca.json, es.json and en.json', () => {
      const defaultAppKeys = collectLeafKeys(defaultAppMessages);

      const caMergedKeys = collectLeafKeys(deepMergeMessages(caJson.shared, caJson.app));
      const esMergedKeys = collectLeafKeys(deepMergeMessages(esJson.shared, esJson.app));
      const enMergedKeys = collectLeafKeys(deepMergeMessages(enJson.shared, enJson.app));

      for (const key of defaultAppKeys) {
        expect(caMergedKeys, `Missing key "${key}" in ca.json`).toContain(key);
        expect(esMergedKeys, `Missing key "${key}" in es.json`).toContain(key);
        expect(enMergedKeys, `Missing key "${key}" in en.json`).toContain(key);
      }

      expect(esMergedKeys).toEqual(caMergedKeys);
      expect(enMergedKeys).toEqual(caMergedKeys);
    });
  });
});
