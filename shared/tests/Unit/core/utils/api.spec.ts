import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sharedCa } from '../../../../src/locales/ca';
import {
  ApiError,
  apiFetch,
  extractApiError,
  getApiBaseUrl,
  getApiLocale,
  getStoredToken,
  registerStorageSyncAdapter,
  removeStoredToken,
  resolveStorageUrl,
  setApiLocale,
  setStoredApiBaseUrl,
  setStoredToken,
} from '../../../../src/core/utils/api';

describe('api.ts utils', () => {
  beforeEach(() => {
    localStorage.clear();
    registerStorageSyncAdapter({});
    setApiLocale('ca');
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('token management', () => {
    it('stores, retrieves and removes token from localStorage', () => {
      expect(getStoredToken()).toBeNull();

      setStoredToken('test-token-123');
      expect(getStoredToken()).toBe('test-token-123');

      removeStoredToken();
      expect(getStoredToken()).toBeNull();
    });

    it('notifies syncAdapter on token change and tolerates adapter without callbacks', () => {
      const onTokenChange = vi.fn();
      registerStorageSyncAdapter({ onTokenChange });

      setStoredToken('new-token');
      expect(onTokenChange).toHaveBeenCalledWith('new-token');

      removeStoredToken();
      expect(onTokenChange).toHaveBeenCalledWith(null);

      registerStorageSyncAdapter({});
      expect(() => setStoredToken('silent-token')).not.toThrow();
      expect(() => removeStoredToken()).not.toThrow();
    });

    it('skips localStorage access when window is undefined (SSR)', () => {
      localStorage.setItem('colla_auth_token', 'existing-token');
      const onTokenChange = vi.fn();
      registerStorageSyncAdapter({ onTokenChange });
      vi.stubGlobal('window', undefined);

      expect(getStoredToken()).toBeNull();

      setStoredToken('ssr-token');
      expect(localStorage.getItem('colla_auth_token')).toBe('existing-token');
      expect(onTokenChange).toHaveBeenCalledWith('ssr-token');

      removeStoredToken();
      expect(localStorage.getItem('colla_auth_token')).toBe('existing-token');
      expect(onTokenChange).toHaveBeenCalledWith(null);
    });
  });

  describe('api url management', () => {
    it('sets and trims trailing slashes from api url and notifies syncAdapter', () => {
      const onApiUrlChange = vi.fn();
      registerStorageSyncAdapter({ onApiUrlChange });

      setStoredApiBaseUrl('https://colla.cat/api///');
      expect(getApiBaseUrl()).toBe('https://colla.cat/api');
      expect(onApiUrlChange).toHaveBeenCalledWith('https://colla.cat/api///');

      setStoredApiBaseUrl('///');
      expect(getApiBaseUrl()).toBe('');

      setStoredApiBaseUrl(null);
      expect(getApiBaseUrl()).toBe('');
      expect(onApiUrlChange).toHaveBeenCalledWith(null);

      registerStorageSyncAdapter({});
      expect(() => setStoredApiBaseUrl('https://colla.cat')).not.toThrow();
    });

    it('skips localStorage for api url in SSR when window is undefined', () => {
      localStorage.setItem('colla_api_url', 'https://stored.colla.cat');
      const onApiUrlChange = vi.fn();
      registerStorageSyncAdapter({ onApiUrlChange });
      vi.stubGlobal('window', undefined);

      expect(getApiBaseUrl()).toBe('');

      setStoredApiBaseUrl('https://ssr.colla.cat');
      expect(localStorage.getItem('colla_api_url')).toBe('https://stored.colla.cat');
      expect(onApiUrlChange).toHaveBeenCalledWith('https://ssr.colla.cat');
    });

    it('resolves storage url correctly for absolute, data, blob and relative paths', () => {
      expect(resolveStorageUrl(null)).toBeNull();
      expect(resolveStorageUrl('')).toBeNull();
      expect(resolveStorageUrl('https://extern.cat/img.jpg')).toBe('https://extern.cat/img.jpg');
      expect(resolveStorageUrl('http://extern.cat/img.jpg')).toBe('http://extern.cat/img.jpg');
      expect(resolveStorageUrl('data:image/png;base64,abc')).toBe('data:image/png;base64,abc');
      expect(resolveStorageUrl('blob:https://colla.cat/123')).toBe('blob:https://colla.cat/123');

      setStoredApiBaseUrl('https://colla.cat');
      expect(resolveStorageUrl('/uploads/photo.jpg')).toBe('https://colla.cat/uploads/photo.jpg');
      expect(resolveStorageUrl('uploads/photo.jpg')).toBe('https://colla.cat/uploads/photo.jpg');
      expect(resolveStorageUrl('uploads/data:photo.jpg')).toBe('https://colla.cat/uploads/data:photo.jpg');
      expect(resolveStorageUrl('/uploads/https://nested.jpg')).toBe('https://colla.cat/uploads/https://nested.jpg');
    });

    it('infers subdirectory base url from meta tag or app base href', () => {
      const meta = document.createElement('meta');
      meta.name = 'app-base-url';
      meta.content = 'http://localhost/colla/';
      document.head.appendChild(meta);

      try {
        expect(getApiBaseUrl()).toBe('http://localhost/colla');
      } finally {
        meta.remove();
      }

      const base = document.createElement('base');
      base.href = 'http://localhost/colla/app/';
      document.head.appendChild(base);

      try {
        expect(getApiBaseUrl()).toBe('/colla');
        expect(resolveStorageUrl('/storage/branding/logo.svg')).toBe('/colla/storage/branding/logo.svg');
      } finally {
        base.remove();
      }
    });
  });

  describe('apiFetch', () => {
    it('injects Bearer token, Accept and Accept-Language headers and normalizes endpoint', async () => {
      setStoredToken('token-abc');
      setApiLocale('ca');
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await apiFetch('test-endpoint');

      expect(fetchMock).toHaveBeenCalledWith(
        '/test-endpoint',
        expect.objectContaining({
          headers: expect.objectContaining({
            Accept: 'application/json',
            'Accept-Language': 'ca',
            Authorization: 'Bearer token-abc',
          }),
        }),
      );
      expect(result).toEqual({ success: true });
    });

    it('omits Authorization and Content-Type when no token or body is provided', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      });
      vi.stubGlobal('fetch', fetchMock);

      await apiFetch('/public-endpoint');

      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      const headers = init.headers as Record<string, string>;
      expect(headers.Authorization).toBeUndefined();
      expect(headers['Content-Type']).toBeUndefined();
    });

    it('sets application/json Content-Type only for string bodies without custom Content-Type', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      });
      vi.stubGlobal('fetch', fetchMock);

      await apiFetch('/json-endpoint', { method: 'POST', body: JSON.stringify({ a: 1 }) });
      const [, jsonInit] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect((jsonInit.headers as Record<string, string>)['Content-Type']).toBe('application/json');

      const formData = new FormData();
      formData.append('key', 'value');
      await apiFetch('/form-endpoint', { method: 'POST', body: formData });
      const [, formInit] = fetchMock.mock.calls[1] as [string, RequestInit];
      expect((formInit.headers as Record<string, string>)['Content-Type']).toBeUndefined();

      await apiFetch('/text-endpoint', {
        method: 'POST',
        body: 'plain text',
        headers: { 'Content-Type': 'text/plain' },
      });
      const [, textInit] = fetchMock.mock.calls[2] as [string, RequestInit];
      expect((textInit.headers as Record<string, string>)['Content-Type']).toBe('text/plain');
    });

    it('updates Accept-Language when setApiLocale is called', async () => {
      setApiLocale('es');
      expect(getApiLocale()).toBe('es');
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true }),
      });
      vi.stubGlobal('fetch', fetchMock);

      await apiFetch('/test-endpoint');

      expect(fetchMock).toHaveBeenCalledWith(
        '/test-endpoint',
        expect.objectContaining({
          headers: expect.objectContaining({
            'Accept-Language': 'es',
          }),
        }),
      );
    });

    it('handles 204 No Content without parsing body', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 204,
      });
      vi.stubGlobal('fetch', fetchMock);

      const result = await apiFetch('/empty-endpoint');
      expect(result).toEqual({});
    });

    it('throws ApiError with name, message and validation errors on JSON error response', async () => {
      const errorPayload = {
        message: 'Dades invàlides',
        errors: { email: ['El correu ja existeix'] },
      };
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => errorPayload,
      });
      vi.stubGlobal('fetch', fetchMock);

      await expect(apiFetch('/fail-endpoint')).rejects.toThrow(ApiError);
      await expect(apiFetch('/fail-endpoint')).rejects.toMatchObject({
        name: 'ApiError',
        status: 422,
        message: 'Dades invàlides',
        errors: { email: ['El correu ja existeix'] },
      });
    });

    it('falls back to localized HTTP error message when error body is not valid JSON', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => {
          throw new SyntaxError('Unexpected token');
        },
      });
      vi.stubGlobal('fetch', fetchMock);

      await expect(apiFetch('/unavailable')).rejects.toMatchObject({
        name: 'ApiError',
        status: 503,
        message: sharedCa.feedback.httpError.replace('{status}', '503'),
        errors: undefined,
      });
    });
  });

  describe('extractApiError', () => {
    it('extracts first validation error, Error message, or fallback', () => {
      expect(extractApiError(new ApiError('Validation', 422, { code: ['Codi invàlid'] }), 'Fallback')).toBe(
        'Codi invàlid',
      );
      expect(extractApiError(new ApiError('Server error', 500), 'Fallback')).toBe('Server error');
      expect(extractApiError(new Error('Network down'), 'Fallback')).toBe('Network down');
      expect(extractApiError('unexpected', 'Fallback')).toBe('Fallback');
    });
  });
});
