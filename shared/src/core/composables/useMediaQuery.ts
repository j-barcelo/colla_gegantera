import { onMounted, onUnmounted, ref, type Ref } from 'vue';

export function useMediaQuery(query: string): Ref<boolean> {
  const matches = ref(false);
  let mediaQuery: MediaQueryList | null = null;

  const update = (): void => {
    matches.value = Boolean(mediaQuery?.matches);
  };

  onMounted(() => {
    if (typeof window === 'undefined') return;
    mediaQuery = window.matchMedia?.(query) ?? null;
    if (!mediaQuery) return;
    update();
    mediaQuery.addEventListener('change', update);
  });

  onUnmounted(() => {
    mediaQuery?.removeEventListener('change', update);
  });

  return matches;
}
