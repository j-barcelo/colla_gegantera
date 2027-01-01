import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { useNotification } from '../../../../src/core/composables/useNotification';
import AppNotification from '../../../../src/ui/AppNotification/AppNotification.vue';
import AppNotificationHost from '../../../../src/ui/AppNotification/AppNotificationHost.vue';

describe('AppNotificationHost.vue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useNotification().clearNotifications();
  });

  afterEach(() => {
    useNotification().clearNotifications();
    vi.useRealTimers();
  });

  it('renders active notifications from useNotification and passes their props', async () => {
    const { notify } = useNotification();
    const wrapper = mount(AppNotificationHost);

    expect(wrapper.findAllComponents(AppNotification)).toHaveLength(0);

    notify({
      title: 'Sortida creada',
      message: 'La trobada s’ha afegit al calendari',
      variant: 'success',
      duration: 5000,
    });
    await nextTick();

    const items = wrapper.findAllComponents(AppNotification);
    expect(items).toHaveLength(1);
    expect(items[0].props('title')).toBe('Sortida creada');
    expect(items[0].props('message')).toBe('La trobada s’ha afegit al calendari');
    expect(items[0].props('variant')).toBe('primary');
    expect(items[0].props('duration')).toBe(5000);
  });

  it('dismisses the matching notification when AppNotification emits close', async () => {
    const { notify, notifications } = useNotification();
    notify({ message: 'Primera notificació', duration: 0 });
    notify({ message: 'Segona notificació', duration: 0 });

    const wrapper = mount(AppNotificationHost);
    const closeButtons = wrapper.findAll('.c-notification__close');
    expect(closeButtons).toHaveLength(2);

    await closeButtons[0].trigger('click');
    await nextTick();

    expect(notifications.value).toHaveLength(1);
    expect(notifications.value[0].message).toBe('Segona notificació');
    expect(wrapper.findAllComponents(AppNotification)).toHaveLength(1);
  });
});
