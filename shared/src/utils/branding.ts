import type { BrandingConfig } from '../types/branding';

const BRANDING_STORAGE_KEY = 'colla_branding';
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const CSS_VAR_NAME_REGEX = /^--[a-z0-9-]+$/;
const UNSAFE_CSS_VALUE_REGEX = /[;{}<>\r\n]|url\s*\(|expression\s*\(/i;

const appliedThemeTokenKeys = new Set<string>();

export interface BrandingStorageSyncAdapter {
  onBrandingChange?: (serializedBranding: string | null) => void | Promise<void>;
}

let brandingSyncAdapter: BrandingStorageSyncAdapter | null = null;

export function registerBrandingSyncAdapter(adapter: BrandingStorageSyncAdapter): void {
  brandingSyncAdapter = adapter;
}

export const DEFAULT_BRANDING: BrandingConfig = {
  colla_name: 'Colla Gegantera',
  primary_color: '#7d726e',
  logo_url: null,
  tokens: {
    '--cl-primary': '#7d726e',
  },
};

export const BRANDING_COLOR_PRESETS = [
  { label: 'Blau Colla', hex: '#0077c9' },
  { label: 'Vermell suau', hex: '#d73b3b' },
  { label: 'Verd maragda', hex: '#008574' },
  { label: 'Morat', hex: '#9a5bb9' },
  { label: 'Ambre fosc', hex: '#b65f01' },
] as const;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_REGEX.test(value.trim());
}

function sanitizeTokenEntry(key: string, rawValue: unknown): string | null {
  if (!CSS_VAR_NAME_REGEX.test(key) || typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  return trimmed && !UNSAFE_CSS_VALUE_REGEX.test(trimmed) ? trimmed : null;
}

function sanitizeThemeTokens(tokens?: Record<string, unknown> | null): Record<string, string> {
  if (!tokens || typeof tokens !== 'object') return {};

  const sanitized: Record<string, string> = {};
  for (const [key, rawValue] of Object.entries(tokens)) {
    const safeValue = sanitizeTokenEntry(key, rawValue);
    if (safeValue !== null) {
      sanitized[key] = safeValue;
    }
  }

  return sanitized;
}

export function normalizeBranding(input?: Partial<BrandingConfig> | null): BrandingConfig {
  const name = input?.colla_name?.trim() || DEFAULT_BRANDING.colla_name;
  const rawColor = input?.primary_color?.trim() ?? '';
  const color = isValidHexColor(rawColor) ? rawColor.toLowerCase() : DEFAULT_BRANDING.primary_color;
  const logoUrl = input?.logo_url || null;
  const tokens: Record<string, string> = {
    ...sanitizeThemeTokens(input?.tokens),
    '--cl-primary': color,
  };

  return {
    colla_name: name,
    primary_color: color,
    logo_url: logoUrl,
    tokens,
  };
}

export function getCachedBranding(): BrandingConfig | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem(BRANDING_STORAGE_KEY);
    if (!raw) return null;
    return normalizeBranding(JSON.parse(raw) as Partial<BrandingConfig>);
  } catch {
    return null;
  }
}

export function setCachedBranding(branding: BrandingConfig | null, syncNative: boolean = true): void {
  const serialized = branding ? JSON.stringify(normalizeBranding(branding)) : null;

  if (typeof window !== 'undefined') {
    try {
      if (serialized) {
        localStorage.setItem(BRANDING_STORAGE_KEY, serialized);
      } else {
        localStorage.removeItem(BRANDING_STORAGE_KEY);
      }
    } catch {
      // Ignorem errors de quota o emmagatzematge privat
    }
  }

  if (syncNative) {
    void brandingSyncAdapter?.onBrandingChange?.(serialized);
  }
}

export function restoreCachedBranding(serialized: string): BrandingConfig | null {
  try {
    const normalized = normalizeBranding(JSON.parse(serialized) as Partial<BrandingConfig>);
    setCachedBranding(normalized, false);
    return normalized;
  } catch {
    return null;
  }
}

export function applyBrandingTheme(branding: BrandingConfig): void {
  if (typeof document === 'undefined') return;

  const normalized = normalizeBranding(branding);
  const tokens = normalized.tokens ?? { '--cl-primary': normalized.primary_color };
  const rootStyle = document.documentElement.style;

  for (const previousKey of appliedThemeTokenKeys) {
    if (!(previousKey in tokens)) {
      rootStyle.removeProperty(previousKey);
      appliedThemeTokenKeys.delete(previousKey);
    }
  }

  for (const [cssVar, cssValue] of Object.entries(tokens)) {
    rootStyle.setProperty(cssVar, cssValue);
    appliedThemeTokenKeys.add(cssVar);
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', normalized.primary_color);
  }

  if (normalized.colla_name) {
    document.title = normalized.colla_name;
  }
}
