import { ApiError, FORM_MESSAGES, optimizeAvatarToWebp, validators } from '@shared';
import { onUnmounted, ref } from 'vue';

/**
 * Manage client-side avatar validation, WebP optimization, preview modal state, and upload errors.
 */
export function useAvatarUpload(onUpload: (file: File) => Promise<void>) {
  const showAvatarModal = ref(false);
  const pendingAvatarFile = ref<File | null>(null);
  const avatarPreviewUrl = ref('');
  const avatarError = ref('');
  const validateAvatarFile = validators.avatarFile();

  const clearAvatarPreview = (): void => {
    if (avatarPreviewUrl.value) {
      URL.revokeObjectURL(avatarPreviewUrl.value);
      avatarPreviewUrl.value = '';
    }
    pendingAvatarFile.value = null;
  };

  const handleAvatarSelected = async (file: File): Promise<void> => {
    avatarError.value = '';

    const validationError = validateAvatarFile(file);
    if (validationError) {
      avatarError.value = validationError;
      return;
    }

    try {
      clearAvatarPreview();
      const optimized = await optimizeAvatarToWebp(file);
      pendingAvatarFile.value = optimized.file;
      avatarPreviewUrl.value = optimized.previewUrl;
      showAvatarModal.value = true;
    } catch (err: unknown) {
      avatarError.value = err instanceof Error ? err.message : FORM_MESSAGES.avatarUpdateFallback;
    }
  };

  const cancelAvatarPreview = (): void => {
    clearAvatarPreview();
    avatarError.value = '';
    showAvatarModal.value = false;
  };

  const confirmAvatarUpload = async (): Promise<boolean> => {
    if (!pendingAvatarFile.value) return false;

    avatarError.value = '';

    try {
      await onUpload(pendingAvatarFile.value);
      clearAvatarPreview();
      showAvatarModal.value = false;
      return true;
    } catch (err: unknown) {
      if (err instanceof ApiError && err.errors?.avatar?.[0]) {
        avatarError.value = err.errors.avatar[0];
      } else if (err instanceof Error && err.message) {
        avatarError.value = err.message;
      } else {
        avatarError.value = FORM_MESSAGES.avatarUpdateFallback;
      }
      return false;
    }
  };

  onUnmounted(() => {
    clearAvatarPreview();
  });

  return {
    showAvatarModal,
    avatarPreviewUrl,
    avatarError,
    handleAvatarSelected,
    cancelAvatarPreview,
    confirmAvatarUpload,
  };
}
