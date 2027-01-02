import { createGesture, type GestureDetail } from '@ionic/vue';
import { nextTick, onMounted, onUnmounted, type Ref } from 'vue';

export type SwipeDirection = 'left' | 'right';

export interface SwipeTarget {
  activeEl: HTMLElement;
  peekEl: HTMLElement | null;
  commit: () => void;
}

export interface UseInteractiveSwipeOptions {
  containerRef: Ref<unknown>;
  enabled: () => boolean;
  resolveTarget: (direction: SwipeDirection, container: HTMLElement) => SwipeTarget | null;
}

interface DragState extends SwipeTarget {
  direction: SwipeDirection;
  peekWasHidden: boolean;
  width: number;
}

const EDGE_GUARD_PX = 24;
const COMMIT_WIDTH_RATIO = 0.3;
const COMMIT_VELOCITY = 0.35;
const MIN_SNAP_MS = 120;
const MAX_SNAP_MS = 240;
const SNAP_EASING = 'cubic-bezier(0.25, 1, 0.5, 1)';
const FALLBACK_WIDTH_PX = 375;

const hasOpenOverlay = (): boolean =>
  Boolean(document.querySelector('ion-modal.show-modal, ion-alert, ion-action-sheet'));

const isEditableTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));

const clampDx = (direction: SwipeDirection, rawDx: number, width: number): number =>
  direction === 'left' ? Math.max(-width, Math.min(0, rawDx)) : Math.min(width, Math.max(0, rawDx));

const resolveElement = (target: unknown): HTMLElement | null => {
  if (target instanceof HTMLElement) return target;
  const el = (target as { $el?: unknown } | null | undefined)?.$el;
  return el instanceof HTMLElement ? el : null;
};

const prefersReducedMotion = (): boolean => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const resetStyles = (el: HTMLElement | null): void => {
  if (!el) return;
  el.style.transform = '';
  el.style.transition = '';
  el.style.willChange = '';
  el.style.zIndex = '';
};

const prepareLayer = (el: HTMLElement, zIndex: string): void => {
  el.style.willChange = 'transform';
  el.style.transition = 'none';
  el.style.zIndex = zIndex;
};

export function useInteractiveSwipe(options: UseInteractiveSwipeOptions): void {
  let gesture: ReturnType<typeof createGesture> | null = null;
  let containerEl: HTMLElement | null = null;
  let drag: DragState | null = null;
  let isAnimating = false;
  let snapTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanupDrag = (committed: boolean): void => {
    if (snapTimer !== null) {
      clearTimeout(snapTimer);
      snapTimer = null;
    }

    if (drag) {
      resetStyles(drag.peekEl);
      if (!committed) {
        resetStyles(drag.activeEl);
        if (drag.peekEl && drag.peekWasHidden) {
          drag.peekEl.classList.add('ion-page-hidden');
        }
      }
      drag = null;
    }

    isAnimating = false;
  };

  const prepareDirection = (direction: SwipeDirection): void => {
    if (drag?.direction === direction || !containerEl) return;

    cleanupDrag(false);

    const target = options.resolveTarget(direction, containerEl);
    if (!target) return;

    const peekEl = target.peekEl && target.peekEl !== target.activeEl ? target.peekEl : null;
    const peekWasHidden = Boolean(peekEl?.classList.contains('ion-page-hidden'));

    prepareLayer(target.activeEl, '102');
    if (peekEl) {
      peekEl.classList.remove('ion-page-hidden', 'ion-page-invisible');
      prepareLayer(peekEl, '101');
    }

    drag = {
      ...target,
      peekEl,
      peekWasHidden,
      direction,
      width: target.activeEl.clientWidth || window.innerWidth || FALLBACK_WIDTH_PX,
    };
  };

  const onMove = (detail: GestureDetail): void => {
    if (isAnimating || detail.deltaX === 0) return;

    prepareDirection(detail.deltaX < 0 ? 'left' : 'right');
    if (!drag) return;

    const dx = clampDx(drag.direction, detail.deltaX, drag.width);
    drag.activeEl.style.transform = `translate3d(${dx}px, 0px, 0px)`;

    if (drag.peekEl) {
      const peekOffset = drag.direction === 'left' ? drag.width + dx : -drag.width + dx;
      drag.peekEl.style.transform = `translate3d(${peekOffset}px, 0px, 0px)`;
    }
  };

  const onEnd = (detail: GestureDetail): void => {
    if (isAnimating) return;
    if (!drag) {
      cleanupDrag(false);
      return;
    }

    const { direction, width, activeEl, peekEl, commit } = drag;
    const dx = clampDx(direction, detail.deltaX, width);
    const progress = Math.abs(dx) / width;
    const isLeft = direction === 'left';
    const velocityMatches = isLeft ? detail.velocityX < -COMMIT_VELOCITY : detail.velocityX > COMMIT_VELOCITY;
    const velocityOpposes = isLeft ? detail.velocityX > COMMIT_VELOCITY : detail.velocityX < -COMMIT_VELOCITY;
    const shouldCommit = !velocityOpposes && (progress >= COMMIT_WIDTH_RATIO || velocityMatches);

    const remaining = shouldCommit ? 1 - progress : progress;
    const duration = prefersReducedMotion()
      ? 0
      : Math.max(MIN_SNAP_MS, Math.min(MAX_SNAP_MS, Math.round(remaining * MAX_SNAP_MS)));

    const activeTargetX = shouldCommit ? (isLeft ? -width : width) : 0;
    const peekTargetX = shouldCommit ? 0 : isLeft ? width : -width;
    const transitionCss = duration > 0 ? `transform ${duration}ms ${SNAP_EASING}` : 'none';

    isAnimating = true;
    activeEl.style.transition = transitionCss;
    activeEl.style.transform = `translate3d(${activeTargetX}px, 0px, 0px)`;

    if (peekEl) {
      peekEl.style.transition = transitionCss;
      peekEl.style.transform = `translate3d(${peekTargetX}px, 0px, 0px)`;
    }

    const finish = (): void => {
      cleanupDrag(shouldCommit);
      if (shouldCommit) commit();
    };

    if (duration === 0) {
      finish();
    } else {
      snapTimer = setTimeout(finish, duration);
    }
  };

  onMounted(async () => {
    await nextTick();
    containerEl = resolveElement(options.containerRef.value);
    if (!containerEl) return;

    gesture = createGesture({
      el: containerEl,
      gestureName: 'interactive-swipe',
      direction: 'x',
      threshold: 12,
      gesturePriority: 20,
      canStart: (detail) => {
        if (isAnimating || !options.enabled() || hasOpenOverlay() || isEditableTarget(detail.event.target)) {
          return false;
        }
        return detail.startX >= EDGE_GUARD_PX && detail.startX <= window.innerWidth - EDGE_GUARD_PX;
      },
      onMove,
      onEnd,
    });
    gesture.enable();
  });

  onUnmounted(() => {
    cleanupDrag(false);
    gesture?.destroy();
  });
}
