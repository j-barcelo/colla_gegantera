import type { User } from '@shared/types/auth';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import UserDetailModal from '../UserDetailModal.vue';

describe('UserDetailModal.vue', () => {
  const activeUser: User = {
    id: 10,
    name: 'Llorenç',
    username: 'llorenc99',
    email: 'llorenc@colla.cat',
    role: 'member',
    is_pending: false,
  };

  const pendingUser: User = {
    id: 11,
    name: 'Nou Membre',
    email: 'nou@colla.cat',
    role: 'member',
    is_pending: true,
  };

  const mountModal = (user: User | null, isOpen = true, extraProps: Record<string, unknown> = {}) =>
    mount(UserDetailModal, {
      props: {
        isOpen,
        user,
        ...extraProps,
      },
      global: {
        stubs: {
          'ion-modal': {
            name: 'IonModal',
            template: '<div v-if="isOpen" class="ion-modal-stub"><slot /></div>',
            props: ['isOpen'],
          },
          'ion-content': { template: '<div><slot /></div>' },
          'ion-icon': true,
          UserAvatar: {
            name: 'UserAvatar',
            template: '<div />',
            props: ['src', 'alt', 'size', 'editable', 'disabled'],
            emits: ['select-file'],
          },
          ProfileDetails: {
            name: 'ProfileDetails',
            template: '<div><slot name="alerts" /></div>',
            props: ['user', 'editable'],
            emits: ['edit'],
          },
          ProfileRoles: {
            name: 'ProfileRoles',
            template: '<div />',
            props: ['user', 'editable'],
            emits: ['edit'],
          },
          AppAlert: {
            name: 'AppAlert',
            template: '<div role="alert"><slot /></div>',
          },
          AppButton: {
            name: 'AppButton',
            template: '<button @click="$emit(\'click\')"><slot /></button>',
          },
        },
      },
    });

  it('renders modal with active user details and handle', () => {
    const wrapper = mountModal(activeUser);

    expect(wrapper.find('#user-modal-title').text().trim().length).toBeGreaterThan(0);
    expect(wrapper.text()).toContain('#llorenc99');
    expect(wrapper.findComponent({ name: 'AppButton' }).text().trim().length).toBeGreaterThan(0);
  });

  it('renders pending user header and cancel authorization button with distinct labels', () => {
    const activeWrapper = mountModal(activeUser);
    const pendingWrapper = mountModal(pendingUser);

    expect(pendingWrapper.text()).toContain('#nou');
    expect(pendingWrapper.find('#user-modal-title').text()).not.toBe(activeWrapper.find('#user-modal-title').text());
    expect(pendingWrapper.findComponent({ name: 'AppButton' }).text()).not.toBe(
      activeWrapper.findComponent({ name: 'AppButton' }).text(),
    );
  });

  it('emits close event on close button click', async () => {
    const wrapper = mountModal(activeUser);
    const closeBtn = wrapper.find('[data-testid="close-modal-btn"]');

    await closeBtn.trigger('click');
    expect(wrapper.emitted('close')).toBeTruthy();
  });

  it('forwards edit-details event from ProfileDetails', async () => {
    const wrapper = mountModal(activeUser);
    const profileDetails = wrapper.findComponent({ name: 'ProfileDetails' });

    await profileDetails.vm.$emit('edit');
    expect(wrapper.emitted('edit-details')).toBeTruthy();
  });

  it('forwards edit-roles event from ProfileRoles', async () => {
    const wrapper = mountModal(activeUser);
    const profileRoles = wrapper.findComponent({ name: 'ProfileRoles' });

    await profileRoles.vm.$emit('edit');
    expect(wrapper.emitted('edit-roles')).toBeTruthy();
  });

  it('emits remove event with user on action button click', async () => {
    const wrapper = mountModal(activeUser);
    const actionBtn = wrapper.findComponent({ name: 'AppButton' });

    await actionBtn.trigger('click');
    expect(wrapper.emitted('remove')).toBeTruthy();
    expect(wrapper.emitted('remove')?.[0]).toEqual([activeUser]);
  });

  it('forwards select-avatar from editable UserAvatar and renders avatarError alert', async () => {
    const wrapper = mountModal(activeUser, true, { avatarError: 'Format no vàlid' });

    const avatar = wrapper.findComponent({ name: 'UserAvatar' });
    expect(avatar.props('editable')).toBe(true);
    expect(wrapper.find('[role="alert"]').text()).toBe('Format no vàlid');

    const file = new File(['img'], 'avatar.webp', { type: 'image/webp' });
    await avatar.vm.$emit('select-file', file);
    expect(wrapper.emitted('select-avatar')).toEqual([[file]]);
  });
});
