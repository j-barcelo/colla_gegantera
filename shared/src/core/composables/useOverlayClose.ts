import { onMounted, onUnmounted, type Ref } from 'vue';

export interface UseOverlayCloseOptions {
  capture?: boolean;
}

/**
 * Registers document-level click-outside and Escape key listeners to close an overlay
 * (dropdowns, popovers, inline option menus, or modals) when open.
 */
export function useOverlayClose(
  rootRef: Ref<HTMLElement | null>,
  isOpen: Ref<boolean>,
  onClose: () => void,
  options: UseOverlayCloseOptions = {},
): void {
  const { capture = false } = options;

  const handleDocumentClick = (event: Event): void => {
    if (!isOpen.value || !rootRef.value) return;

    const target = event.target as Node | null;
    if (target && !rootRef.value.contains(target)) {
      onClose();
    }
  };

  const handleDocumentKeydown = (event: KeyboardEvent): void => {
    if (isOpen.value && event.key === 'Escape') {
      onClose();
    }
  };

  onMounted(() => {
    if (typeof document === 'undefined') return;
    document.addEventListener('click', handleDocumentClick, { capture });
    document.addEventListener('keydown', handleDocumentKeydown);
  });

  onUnmounted(() => {
    if (typeof document === 'undefined') return;
    document.removeEventListener('click', handleDocumentClick, { capture });
    document.removeEventListener('keydown', handleDocumentKeydown);
  });
}
