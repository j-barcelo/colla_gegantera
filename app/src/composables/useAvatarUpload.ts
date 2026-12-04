import { ApiError, FORM_MESSAGES, optimizeAvatarToWebp, useNotification, validators } from '@shared';
import { onUnmounted, ref } from 'vue';

function resolveAvatarErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.errors?.avatar?.[0]) {
    return err.errors.avatar[0];
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return FORM_MESSAGES.avatarUpdateFallback;
}

/**
 * Manage client-side avatar validation, WebP optimization, preview modal state, and upload errors.
 */
export function useAvatarUpload(onUpload: (file: File) => Promise<void>) {
  const { notify } = useNotification();
  const showAvatarModal = ref(false);
  const pendingAvatarFile = ref<File | null>(null);
  const avatarPreviewUrl = ref('');
  const avatarError = ref('');
  const validateAvatarFile = validators.avatarFile();

  const reportAvatarError = (message: string): void => {
    avatarError.value = message;
    notify({ message, variant: 'danger' });
  };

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
      reportAvatarError(validationError);
      return;
    }

    try {
      clearAvatarPreview();
      const optimized = await optimizeAvatarToWebp(file);
      pendingAvatarFile.value = optimized.file;
      avatarPreviewUrl.value = optimized.previewUrl;
      showAvatarModal.value = true;
    } catch (err: unknown) {
      reportAvatarError(resolveAvatarErrorMessage(err));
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
      reportAvatarError(resolveAvatarErrorMessage(err));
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
