import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { t } from '../../../../../../src/modules/i18n/instance';
import AttendanceToggle from '../../../../../../src/modules/events/components/AttendanceToggle/AttendanceToggle.vue';

describe('AttendanceToggle.vue', () => {
  it('opens confirm and decline options when pending is clicked, then emits selected status', async () => {
    const wrapper = mount(AttendanceToggle, { props: { status: 'pending' } });

    const pendingBtn = wrapper.find('[data-testid="attendance-toggle-btn"]');
    expect(pendingBtn.classes()).toContain('c-attendance-toggle__btn--pending');
    expect(pendingBtn.attributes('aria-label')).toBe(t('events.pendingAriaLabel'));

    await pendingBtn.trigger('click');

    expect(wrapper.emitted('select-status')).toBeUndefined();
    expect(wrapper.emitted('update:choosing')).toEqual([[true]]);
    expect(wrapper.find('[data-testid="attendance-confirm-btn"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="attendance-decline-btn"]').exists()).toBe(true);

    await wrapper.find('[data-testid="attendance-confirm-btn"]').trigger('click');
    expect(wrapper.emitted('select-status')).toEqual([['confirmed']]);
    expect(wrapper.emitted('update:choosing')?.at(-1)).toEqual([false]);
  });

  it('emits declined when decline option is clicked from pending choices', async () => {
    const wrapper = mount(AttendanceToggle, { props: { status: 'pending' } });

    await wrapper.find('[data-testid="attendance-toggle-btn"]').trigger('click');
    await wrapper.find('[data-testid="attendance-decline-btn"]').trigger('click');

    expect(wrapper.emitted('select-status')).toEqual([['declined']]);
  });

  it('renders confirmed and declined states and emits pending when clicked', async () => {
    const confirmedWrapper = mount(AttendanceToggle, { props: { status: 'confirmed' } });
    const confirmedBtn = confirmedWrapper.find('[data-testid="attendance-toggle-btn"]');
    expect(confirmedBtn.classes()).toContain('c-attendance-toggle__btn--confirmed');
    expect(confirmedBtn.attributes('aria-pressed')).toBe('true');

    await confirmedBtn.trigger('click');
    expect(confirmedWrapper.emitted('select-status')).toEqual([['pending']]);

    const declinedWrapper = mount(AttendanceToggle, { props: { status: 'declined' } });
    const declinedBtn = declinedWrapper.find('[data-testid="attendance-toggle-btn"]');
    expect(declinedBtn.classes()).toContain('c-attendance-toggle__btn--declined');
    expect(declinedBtn.attributes('aria-pressed')).toBe('false');

    await declinedBtn.trigger('click');
    expect(declinedWrapper.emitted('select-status')).toEqual([['pending']]);
  });
});
