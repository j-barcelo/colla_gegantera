import { describe, expect, it, vi } from 'vitest';
import { instantTransition, slideFromLeftTransition, slideFromRightTransition } from '@/core/utils/pageTransitions';

interface MockAnimation {
  duration: ReturnType<typeof vi.fn>;
  easing: ReturnType<typeof vi.fn>;
  addElement: ReturnType<typeof vi.fn>;
  fill: ReturnType<typeof vi.fn>;
  beforeRemoveClass: ReturnType<typeof vi.fn>;
  afterClearStyles: ReturnType<typeof vi.fn>;
  fromTo: ReturnType<typeof vi.fn>;
  addAnimation: ReturnType<typeof vi.fn>;
}

const createdAnimations: MockAnimation[] = [];

vi.mock('@ionic/vue', () => {
  const createAnim = () => {
    const anim: MockAnimation = {
      duration: vi.fn().mockReturnThis(),
      easing: vi.fn().mockReturnThis(),
      addElement: vi.fn().mockReturnThis(),
      fill: vi.fn().mockReturnThis(),
      beforeRemoveClass: vi.fn().mockReturnThis(),
      afterClearStyles: vi.fn().mockReturnThis(),
      fromTo: vi.fn().mockReturnThis(),
      addAnimation: vi.fn().mockReturnThis(),
    };
    createdAnimations.push(anim);
    return anim;
  };

  return {
    createAnimation: createAnim,
  };
});

describe('pageTransitions.ts', () => {
  it('slides entering page from left and leaving page to right', () => {
    createdAnimations.length = 0;
    const baseEl = document.createElement('div');
    const enteringEl = document.createElement('div');
    enteringEl.classList.add('ion-page');
    const leavingEl = document.createElement('div');
    leavingEl.classList.add('ion-page');

    const anim = slideFromLeftTransition(baseEl, {
      duration: 300,
      enteringEl,
      leavingEl,
    });

    expect(anim.duration).toHaveBeenCalledWith(300);
    expect(createdAnimations[1].fromTo).toHaveBeenCalledWith('transform', 'translateX(-100%)', 'translateX(0%)');
    expect(createdAnimations[2].fromTo).toHaveBeenCalledWith('transform', 'translateX(0%)', 'translateX(100%)');
  });

  it('resolves nested .ion-page elements and applies default duration', () => {
    const baseEl = document.createElement('div');
    const enteringEl = document.createElement('div');
    const childEntering = document.createElement('div');
    childEntering.classList.add('ion-page');
    enteringEl.appendChild(childEntering);
    const leavingEl = document.createElement('div');

    const anim = slideFromLeftTransition(baseEl, { enteringEl, leavingEl });

    expect(anim.duration).toHaveBeenCalledWith(320);
  });

  it('slides entering page from right and leaving page to left', () => {
    createdAnimations.length = 0;
    const baseEl = document.createElement('div');
    const enteringEl = document.createElement('div');
    enteringEl.classList.add('ion-page');
    const leavingEl = document.createElement('div');
    leavingEl.classList.add('ion-page');

    const anim = slideFromRightTransition(baseEl, {
      duration: 250,
      enteringEl,
      leavingEl,
    });

    expect(anim.duration).toHaveBeenCalledWith(250);
    expect(createdAnimations[1].fromTo).toHaveBeenCalledWith('transform', 'translateX(100%)', 'translateX(0%)');
    expect(createdAnimations[2].fromTo).toHaveBeenCalledWith('transform', 'translateX(0%)', 'translateX(-100%)');
  });

  it('creates instantTransition with 0ms duration, reveals entering page, and clears swipe inline styles', () => {
    createdAnimations.length = 0;
    const baseEl = document.createElement('div');
    const enteringEl = document.createElement('div');
    enteringEl.classList.add('ion-page');
    const leavingEl = document.createElement('div');
    leavingEl.classList.add('ion-page');

    const withBoth = instantTransition(baseEl, { enteringEl, leavingEl });
    expect(withBoth.duration).toHaveBeenCalledWith(0);
    expect(withBoth.addAnimation).toHaveBeenCalledTimes(2);
    expect(createdAnimations[1].afterClearStyles).toHaveBeenCalledWith([
      'transform',
      'transition',
      'will-change',
      'z-index',
    ]);
    expect(createdAnimations[2].afterClearStyles).toHaveBeenCalledWith([
      'transform',
      'transition',
      'will-change',
      'z-index',
    ]);

    const withoutEls = instantTransition(baseEl);
    expect(withoutEls.duration).toHaveBeenCalledWith(0);
    expect(withoutEls.addAnimation).not.toHaveBeenCalled();
  });
});
