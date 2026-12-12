import { useNotification } from '@shared';
import { watch } from 'vue';

/**
 * Forward reactive server error messages and explicit validation errors to a danger toast.
 */
export function useErrorToast(errorMessage: () => string) {
  const { notify } = useNotification();

  const showErrorToast = (message: string): void => {
    if (message) notify({ message, variant: 'danger' });
  };

  watch(errorMessage, (message) => {
    showErrorToast(message);
  });

  return { showErrorToast };
}
