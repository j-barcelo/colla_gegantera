import { computed, ref } from 'vue';
import { sharedCa } from '../../../locales/ca';
import type { BrandingConfig, UpdateBrandingPayload } from '../types/branding';
import { apiFetch } from '../../../core/utils/api';
import {
  applyBrandingTheme,
  DEFAULT_BRANDING,
  getCachedBranding,
  normalizeBranding,
  setCachedBranding,
} from '../utils/branding';

const branding = ref<BrandingConfig>(getCachedBranding() ?? { ...DEFAULT_BRANDING });
const isLoadingBranding = ref<boolean>(false);
const brandingError = ref<string | null>(null);

function setBranding(nextBranding: Partial<BrandingConfig>): BrandingConfig {
  const normalized = normalizeBranding(nextBranding);
  branding.value = normalized;
  setCachedBranding(normalized);
  applyBrandingTheme(normalized);
  return normalized;
}

function hydrateBranding(): BrandingConfig {
  const cached = getCachedBranding();
  const resolved = cached ?? { ...DEFAULT_BRANDING };
  branding.value = resolved;
  applyBrandingTheme(resolved);
  return resolved;
}

async function fetchBranding(): Promise<BrandingConfig> {
  isLoadingBranding.value = true;
  try {
    const response = await apiFetch<{ data: BrandingConfig }>('/api/branding');
    return setBranding(response.data);
  } catch {
    return branding.value;
  } finally {
    isLoadingBranding.value = false;
  }
}

function buildUpdateBrandingBody(payload: UpdateBrandingPayload): FormData | string {
  if (!payload.colla_logo) {
    return JSON.stringify({
      colla_name: payload.colla_name,
      primary_color: payload.primary_color,
      remove_logo: Boolean(payload.remove_logo),
    });
  }

  const formData = new FormData();
  formData.append('_method', 'PUT');
  formData.append('colla_name', payload.colla_name);
  formData.append('primary_color', payload.primary_color);
  formData.append('colla_logo', payload.colla_logo);
  if (payload.remove_logo) formData.append('remove_logo', 'true');

  return formData;
}

async function updateBranding(payload: UpdateBrandingPayload): Promise<BrandingConfig> {
  isLoadingBranding.value = true;
  brandingError.value = null;

  try {
    const hasFile = Boolean(payload.colla_logo);
    const response = await apiFetch<{ message: string; data: BrandingConfig }>('/api/admin/branding', {
      method: hasFile ? 'POST' : 'PUT',
      body: buildUpdateBrandingBody(payload),
    });

    return setBranding(response.data);
  } catch (err: unknown) {
    brandingError.value = err instanceof Error ? err.message : sharedCa.feedback.brandingUpdateError;
    throw err;
  } finally {
    isLoadingBranding.value = false;
  }
}

function resetBranding(): void {
  branding.value = { ...DEFAULT_BRANDING };
  brandingError.value = null;
  setCachedBranding(null);
  applyBrandingTheme(branding.value);
}

export function useBranding() {
  return {
    branding: computed(() => branding.value),
    isLoading: computed(() => isLoadingBranding.value),
    error: computed(() => brandingError.value),
    hydrateBranding,
    fetchBranding,
    updateBranding,
    setBranding,
    resetBranding,
  };
}
