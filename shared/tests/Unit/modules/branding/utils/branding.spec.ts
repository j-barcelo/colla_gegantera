import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrandingConfig } from '../../../../../src/modules/branding/types/branding';
import {
  applyBrandingTheme,
  DEFAULT_BRANDING,
  getCachedBranding,
  isValidHexColor,
  normalizeBranding,
  registerBrandingSyncAdapter,
  restoreCachedBranding,
  setCachedBranding,
} from '../../../../../src/modules/branding/utils/branding';

describe('branding.ts utils', () => {
  beforeEach(() => {
    localStorage.clear();
    registerBrandingSyncAdapter({});
    document.head.innerHTML = '';
    document.documentElement.style.cssText = '';
    document.title = '';
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('isValidHexColor', () => {
    it('validates 6-digit hex colors with optional surrounding whitespace', () => {
      expect(isValidHexColor('#0077c9')).toBe(true);
      expect(isValidHexColor('  #AABBCC  ')).toBe(true);
      expect(isValidHexColor('#fff')).toBe(false);
      expect(isValidHexColor('0077c9')).toBe(false);
      expect(isValidHexColor('#gggggg')).toBe(false);
      expect(isValidHexColor('')).toBe(false);
    });
  });

  describe('normalizeBranding', () => {
    it('returns default branding when input is null, undefined, or empty', () => {
      expect(normalizeBranding()).toEqual(DEFAULT_BRANDING);
      expect(normalizeBranding(null)).toEqual(DEFAULT_BRANDING);
      expect(normalizeBranding({})).toEqual(DEFAULT_BRANDING);
    });

    it('trims colla_name and primary_color, lowercases hex, and preserves logo_url', () => {
      const normalized = normalizeBranding({
        colla_name: '  Colla de Prova  ',
        primary_color: '  #0077C9  ',
        logo_url: 'https://colla.cat/logo.png',
      });

      expect(normalized).toEqual({
        colla_name: 'Colla de Prova',
        primary_color: '#0077c9',
        logo_url: 'https://colla.cat/logo.png',
        tokens: {
          '--cl-primary': '#0077c9',
        },
      });
    });

    it('falls back to defaults for whitespace-only colla_name and invalid primary_color', () => {
      const normalized = normalizeBranding({
        colla_name: '   ',
        primary_color: 'not-a-hex',
        logo_url: '',
      });

      expect(normalized).toEqual(DEFAULT_BRANDING);
    });

    it('sanitizes theme tokens by rejecting invalid keys, non-string values, non-object tokens, and unsafe CSS', () => {
      const withInvalidTokensType = normalizeBranding({
        tokens: 'not-an-object' as unknown as Record<string, string>,
      });
      expect(withInvalidTokensType.tokens).toEqual({
        '--cl-primary': DEFAULT_BRANDING.primary_color,
      });

      const normalized = normalizeBranding({
        primary_color: '#d73b3b',
        tokens: {
          '--cl-accent': '  #112233  ',
          '--cl-empty': '   ',
          '--cl-non-string': 42 as unknown as string,
          '--cl-semicolon': '#111; color: red',
          '--cl-url': 'url(https://evil.test/x.png)',
          '--cl-expression': 'expression(alert(1))',
          'invalid-key': '#445566',
          '--UPPERCASE': '#778899',
          '--cl-primary': '#000000',
        },
      });

      expect(normalized.tokens).toEqual({
        '--cl-accent': '#112233',
        '--cl-primary': '#d73b3b',
      });
    });
  });

  describe('cache and sync helpers', () => {
    it('gets, sets, and clears cached branding in localStorage', () => {
      expect(getCachedBranding()).toBeNull();

      const custom: BrandingConfig = {
        colla_name: 'Gegants de Vic',
        primary_color: '#008574',
        logo_url: 'https://vic.cat/logo.webp',
      };
      setCachedBranding(custom);

      expect(getCachedBranding()).toEqual({
        colla_name: 'Gegants de Vic',
        primary_color: '#008574',
        logo_url: 'https://vic.cat/logo.webp',
        tokens: {
          '--cl-primary': '#008574',
        },
      });

      setCachedBranding(null);
      expect(localStorage.getItem('colla_branding')).toBeNull();
      expect(getCachedBranding()).toBeNull();
    });

    it('returns null from getCachedBranding when stored JSON is malformed or window is undefined', () => {
      localStorage.setItem('colla_branding', '{broken-json');
      expect(getCachedBranding()).toBeNull();

      localStorage.setItem('colla_branding', JSON.stringify(DEFAULT_BRANDING));
      vi.stubGlobal('window', undefined);
      expect(getCachedBranding()).toBeNull();
    });

    it('respects syncNative flag, tolerates missing adapter callback, and skips localStorage in SSR', () => {
      const onBrandingChange = vi.fn();
      registerBrandingSyncAdapter({ onBrandingChange });

      setCachedBranding(DEFAULT_BRANDING, false);
      expect(onBrandingChange).not.toHaveBeenCalled();

      setCachedBranding(DEFAULT_BRANDING, true);
      expect(onBrandingChange).toHaveBeenCalledWith(JSON.stringify(DEFAULT_BRANDING));

      registerBrandingSyncAdapter({});
      expect(() => setCachedBranding(DEFAULT_BRANDING)).not.toThrow();

      localStorage.clear();
      registerBrandingSyncAdapter({ onBrandingChange });
      vi.stubGlobal('window', undefined);
      setCachedBranding(DEFAULT_BRANDING);
      expect(localStorage.getItem('colla_branding')).toBeNull();
      expect(onBrandingChange).toHaveBeenCalledTimes(2);
    });

    it('restores serialized branding without triggering native sync and returns null on invalid JSON', () => {
      const onBrandingChange = vi.fn();
      registerBrandingSyncAdapter({ onBrandingChange });

      const restored = restoreCachedBranding(
        JSON.stringify({
          colla_name: 'Colla Restaurada',
          primary_color: '#9A5BB9',
          logo_url: null,
        }),
      );

      expect(restored).toEqual({
        colla_name: 'Colla Restaurada',
        primary_color: '#9a5bb9',
        logo_url: null,
        tokens: {
          '--cl-primary': '#9a5bb9',
        },
      });
      expect(getCachedBranding()).toEqual(restored);
      expect(onBrandingChange).not.toHaveBeenCalled();

      expect(restoreCachedBranding('{not-json')).toBeNull();
    });
  });

  describe('applyBrandingTheme', () => {
    it('applies CSS custom properties, removes stale ones, updates meta theme-color and document title', () => {
      const meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      meta.setAttribute('content', '#000000');
      document.head.appendChild(meta);

      const removePropertySpy = vi.spyOn(document.documentElement.style, 'removeProperty');

      applyBrandingTheme({
        colla_name: 'Colla Primera',
        primary_color: '#0077c9',
        logo_url: null,
        tokens: {
          '--cl-accent': '#112233',
          '--cl-secondary': '#445566',
        },
      });

      expect(document.documentElement.style.getPropertyValue('--cl-primary')).toBe('#0077c9');
      expect(document.documentElement.style.getPropertyValue('--cl-accent')).toBe('#112233');
      expect(document.documentElement.style.getPropertyValue('--cl-secondary')).toBe('#445566');
      expect(meta.getAttribute('content')).toBe('#0077c9');
      expect(document.title).toBe('Colla Primera');

      removePropertySpy.mockClear();

      applyBrandingTheme({
        colla_name: 'Colla Segona',
        primary_color: '#d73b3b',
        logo_url: null,
        tokens: {
          '--cl-accent': '#112233',
        },
      });

      expect(removePropertySpy).toHaveBeenCalledTimes(1);
      expect(removePropertySpy).toHaveBeenCalledWith('--cl-secondary');
      expect(document.documentElement.style.getPropertyValue('--cl-secondary')).toBe('');
      expect(document.documentElement.style.getPropertyValue('--cl-accent')).toBe('#112233');
      expect(document.documentElement.style.getPropertyValue('--cl-primary')).toBe('#d73b3b');
      expect(meta.getAttribute('content')).toBe('#d73b3b');
      expect(document.title).toBe('Colla Segona');

      removePropertySpy.mockClear();

      applyBrandingTheme({
        colla_name: 'Colla Tercera',
        primary_color: '#008574',
        logo_url: null,
        tokens: {},
      });

      expect(removePropertySpy).toHaveBeenCalledTimes(1);
      expect(removePropertySpy).toHaveBeenCalledWith('--cl-accent');
    });

    it('does nothing when document is undefined (SSR)', () => {
      vi.stubGlobal('document', undefined);
      expect(() => applyBrandingTheme(DEFAULT_BRANDING)).not.toThrow();
    });
  });
});
