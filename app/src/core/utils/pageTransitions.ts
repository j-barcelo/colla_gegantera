import type { Animation } from '@ionic/vue';
import { createAnimation } from '@ionic/vue';

interface TransitionOptions {
  duration?: number;
  enteringEl?: HTMLElement;
  leavingEl?: HTMLElement;
}

const getIonPage = (el: HTMLElement): HTMLElement => {
  if (el.classList.contains('ion-page')) return el;
  return (el.querySelector(':scope > .ion-page, .ion-page') as HTMLElement) || el;
};

const createHorizontalSlideTransition = (enterFrom: 'left' | 'right', opts?: TransitionOptions): Animation => {
  const fromLeft = enterFrom === 'left';
  const enterStartX = fromLeft ? '-100%' : '100%';
  const leaveEndX = fromLeft ? '100%' : '-100%';

  const root = createAnimation();
  const duration = opts?.duration || 320;
  root.duration(duration).easing('cubic-bezier(0.25, 1, 0.5, 1)');

  if (opts?.enteringEl) {
    const enteringEl = getIonPage(opts.enteringEl);
    root.addAnimation(
      createAnimation()
        .addElement(enteringEl)
        .fill('both')
        .beforeRemoveClass('ion-page-invisible')
        .fromTo('transform', `translateX(${enterStartX})`, 'translateX(0%)')
        .fromTo('opacity', 0.9, 1),
    );
  }

  if (opts?.leavingEl) {
    const leavingEl = getIonPage(opts.leavingEl);
    root.addAnimation(
      createAnimation()
        .addElement(leavingEl)
        .fill('both')
        .fromTo('transform', 'translateX(0%)', `translateX(${leaveEndX})`)
        .fromTo('opacity', 1, 0.9),
    );
  }

  return root;
};

/**
 * Transició de lliscament des de l'esquerra (p. ex. Inici -> Administració).
 */
export const slideFromLeftTransition = (_baseEl: HTMLElement, opts?: TransitionOptions): Animation =>
  createHorizontalSlideTransition('left', opts);

/**
 * Transició de lliscament des de la dreta (p. ex. Administració -> Inici).
 */
export const slideFromRightTransition = (_baseEl: HTMLElement, opts?: TransitionOptions): Animation =>
  createHorizontalSlideTransition('right', opts);

const SWIPE_INLINE_STYLES = ['transform', 'transition', 'will-change', 'z-index'];

/**
 * Transició instantània (0ms) per completar navegacions després d'un gest interactiu 1:1.
 */
export const instantTransition = (_baseEl: HTMLElement, opts?: TransitionOptions): Animation => {
  const root = createAnimation().duration(0);

  if (opts?.enteringEl) {
    root.addAnimation(
      createAnimation()
        .addElement(getIonPage(opts.enteringEl))
        .beforeRemoveClass('ion-page-invisible')
        .afterClearStyles(SWIPE_INLINE_STYLES),
    );
  }

  if (opts?.leavingEl) {
    root.addAnimation(createAnimation().addElement(getIonPage(opts.leavingEl)).afterClearStyles(SWIPE_INLINE_STYLES));
  }

  return root;
};
