import { popModalSystemBars, pushModalSystemBars, type SystemBarTheme } from '@/core/services/systemBars';
import { onUnmounted, watch } from 'vue';

/**
 * Syncs Capacitor system bar contrast while a fullscreen modal is open.
 */
export function useModalSystemBars(isOpen: () => boolean, key: string, theme: SystemBarTheme): void {
  watch(
    isOpen,
    (open) => {
      if (open) {
        void pushModalSystemBars(key, theme);
      } else {
        void popModalSystemBars(key);
      }
    },
    { immediate: true },
  );

  onUnmounted(() => {
    void popModalSystemBars(key);
  });
}
