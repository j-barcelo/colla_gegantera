import { setApiLocale } from '@shared/core/utils/api';
import { i18n, locale, registerBaseLocaleMessages, t } from '@shared/modules/i18n/instance';
import { deepMergeMessages } from '@shared/modules/i18n/utils/i18n';
import { app as defaultAppSection, shared as defaultSharedSection } from '../../../../backend/lang/locales/ca.json';

export const defaultAppMessages = deepMergeMessages(defaultSharedSection, defaultAppSection);

registerBaseLocaleMessages(defaultAppSection);

const ROLE_ALIAS_MAP: Record<string, string> = {
  admin: 'administracio',
  member: 'portadors',
};

function normalizeRoleSlug(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .replaceAll(/[^a-z0-9]+/g, '-');

  let start = 0;
  while (start < slug.length && slug[start] === '-') start++;

  let end = slug.length;
  while (end > start && slug[end - 1] === '-') end--;

  return slug.slice(start, end);
}

/**
 * Translate a canonical colla role using its slug (or normalized label), falling back to the raw label.
 */
export function translateRoleLabel(label: string, slug?: string | null): string {
  const rawCandidate = slug?.trim() || label;
  const normalized = normalizeRoleSlug(rawCandidate);
  const canonicalSlug = ROLE_ALIAS_MAP[normalized] ?? normalized;

  if (canonicalSlug) {
    const key = `domain.roles.canonical.${canonicalSlug}`;
    if (i18n.global.te(key)) {
      return t(key);
    }
  }

  return label;
}

setApiLocale(locale.value);

export { i18n };
export default i18n;
