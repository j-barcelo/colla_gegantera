import { useMediaQuery } from '@shared';
import type { Ref } from 'vue';

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

export function useDesktopViewport(): { isDesktop: Ref<boolean> } {
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY);
  return { isDesktop };
}
