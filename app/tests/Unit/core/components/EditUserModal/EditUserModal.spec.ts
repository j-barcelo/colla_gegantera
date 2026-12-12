import { useNotification } from '@shared';
import type { User } from '@/modules/auth/types/auth';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import EditUserModal from '@/core/components/EditUserModal/EditUserModal.vue';

describe('EditUserModal.vue', () => {
  beforeEach(() => {
    useNotification().clearNotifications();
  });
  const mockUser: User = {
    id: 1,
    name: 'Antoni',
    surname: 'Rosselló',
    email: 'antoni@colla.cat',
    phone: '600123456',
    address: 'Carrer Gran 5',
    role: 'member',
  };

  const mountModal = (props = {}) =>
    mount(EditUserModal, {
      props: {
        isOpen: true,
        user: mockUser,
        ...props,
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
          AppAlert: {
            name: 'AppAlert',
            template: '<div role="alert"><slot /></div>',
          },
          AppInput: {
            name: 'AppInput',
            template: `
              <div class="app-input-wrapper">
                <label :for="id">{{ label }}</label>
                <input
                  :id="id"
                  :name="name"
                  :value="modelValue"
                  :disabled="disabled"
                  @input="$emit('update:modelValue', $event.target.value)"
                />
              </div>
            `,
            props: ['modelValue', 'label', 'disabled', 'validator', 'id', 'type', 'name', 'autocomplete'],
            emits: ['update:modelValue'],
          },
          AppButton: {
            name: 'AppButton',
            template:
              '<button :data-testid="$attrs[\'data-testid\']" :type="type" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
            props: ['type', 'disabled'],
          },
        },
      },
    });

  it('pre-fills fields with user data', () => {
    const wrapper = mountModal();

    expect(wrapper.find('#edit-user-title').text()).toMatch(/dades personals/i);
    expect(wrapper.find<HTMLInputElement>('#edit-user-name').element.value).toBe('Antoni');
    expect(wrapper.find<HTMLInputElement>('#edit-user-surname').element.value).toBe('Rosselló');
    expect(wrapper.find<HTMLInputElement>('#edit-user-email').element.value).toBe('antoni@colla.cat');
    expect(wrapper.find<HTMLInputElement>('#edit-user-phone').element.value).toBe('600123456');
    expect(wrapper.find<HTMLInputElement>('#edit-user-address').element.value).toBe('Carrer Gran 5');
  });

  it('emits save with updated data when form is submitted', async () => {
    const wrapper = mountModal();

    await wrapper.find('#edit-user-name').setValue('Bernat');
    await wrapper.find('form').trigger('submit.prevent');

    expect(wrapper.emitted('save')).toBeTruthy();
    expect(wrapper.emitted('save')?.[0]).toEqual([
      {
        name: 'Bernat',
        surname: 'Rosselló',
        email: 'antoni@colla.cat',
        phone: '600123456',
        address: 'Carrer Gran 5',
      },
    ]);
  });

  it('shows danger toast if required fields are missing on submit', async () => {
    const wrapper = mountModal({
      user: { id: 1, name: '', surname: '', email: '', role: 'member' },
    });

    await wrapper.find('form').trigger('submit.prevent');
    const { notifications } = useNotification();
    expect(notifications.value).toHaveLength(1);
    expect(notifications.value[0].variant).toBe('danger');
    expect(notifications.value[0].message.trim().length).toBeGreaterThan(0);
    expect(wrapper.emitted('save')).toBeFalsy();
  });

  it('emits close and update:isOpen on cancel button', async () => {
    const wrapper = mountModal();
    const cancelBtn = wrapper.find('[data-testid="cancel-btn"]');

    expect(cancelBtn.exists()).toBe(true);
    await cancelBtn.trigger('click');
    expect(wrapper.emitted('close')).toBeTruthy();
    expect(wrapper.emitted('update:isOpen')?.[0]).toEqual([false]);
  });

  it('displays loading state and danger toast on external error', async () => {
    const wrapper = mountModal({ isSaving: true });
    await wrapper.setProps({ errorMessage: 'Error de servidor' });

    expect(useNotification().notifications.value).toContainEqual(
      expect.objectContaining({ message: 'Error de servidor', variant: 'danger' }),
    );
    expect(wrapper.find<HTMLButtonElement>('[data-testid="save-btn"]').element.disabled).toBe(true);
  });
});
