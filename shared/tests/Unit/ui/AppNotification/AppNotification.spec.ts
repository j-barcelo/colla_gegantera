import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sharedCa } from '../../../../src/locales/ca';
import AppNotification from '../../../../src/ui/AppNotification/AppNotification.vue';

describe('AppNotification.vue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders message with default variant, close button, and progress bar', () => {
    const wrapper = mount(AppNotification, {
      props: {
        id: 'notif-1',
        message: 'Canvis desats correctament',
      },
    });

    expect(wrapper.element.tagName).toBe('OUTPUT');
    expect(wrapper.classes()).toContain('c-notification');
    expect(wrapper.classes()).toContain('c-notification--dark');
    expect(wrapper.attributes('style')).toContain('--notification-duration: 4000ms');
    expect(wrapper.find('.c-notification__title').exists()).toBe(false);
    expect(wrapper.find('.c-notification__message').text()).toBe('Canvis desats correctament');

    const closeButton = wrapper.find('.c-notification__close');
    expect(closeButton.exists()).toBe(true);
    expect(closeButton.attributes('aria-label')).toBe(sharedCa.common.closeNotification);
    expect(wrapper.find('.c-notification__progress-track').exists()).toBe(true);
  });

  it('renders optional title, custom variant, custom closeLabel, and hides close button when not dismissible', () => {
    const wrapper = mount(AppNotification, {
      props: {
        id: 'notif-2',
        title: 'Error de connexió',
        message: 'Torna-ho a provar',
        variant: 'danger',
        dismissible: false,
        duration: 0,
      },
    });

    expect(wrapper.classes()).toContain('c-notification--danger');
    expect(wrapper.find('.c-notification__title').text()).toBe('Error de connexió');
    expect(wrapper.find('.c-notification__close').exists()).toBe(false);
    expect(wrapper.find('.c-notification__progress-track').exists()).toBe(false);

    vi.advanceTimersByTime(10000);
    expect(wrapper.emitted('close')).toBeUndefined();
  });

  it('auto-emits close after duration elapses', () => {
    const wrapper = mount(AppNotification, {
      props: {
        id: 'notif-auto',
        message: 'Auto tancament',
        duration: 2500,
      },
    });

    vi.advanceTimersByTime(2499);
    expect(wrapper.emitted('close')).toBeUndefined();

    vi.advanceTimersByTime(1);
    expect(wrapper.emitted('close')).toEqual([['notif-auto']]);
  });

  it('emits close on button click and cancels pending auto-close timer', async () => {
    const wrapper = mount(AppNotification, {
      props: {
        id: 'notif-click',
        message: 'Tancament manual',
        duration: 3000,
        closeLabel: 'Tancar avís',
      },
    });

    const closeButton = wrapper.find('.c-notification__close');
    expect(closeButton.attributes('aria-label')).toBe('Tancar avís');

    await closeButton.trigger('click');
    expect(wrapper.emitted('close')).toEqual([['notif-click']]);

    vi.advanceTimersByTime(5000);
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('clears pending timer on unmount', () => {
    const wrapper = mount(AppNotification, {
      props: {
        id: 'notif-unmount',
        message: 'Desmuntat abans de temps',
        duration: 2000,
      },
    });

    wrapper.unmount();
    vi.advanceTimersByTime(3000);
    expect(wrapper.emitted('close')).toBeUndefined();
  });
});
