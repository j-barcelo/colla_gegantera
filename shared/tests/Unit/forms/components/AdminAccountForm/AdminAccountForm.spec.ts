import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AdminAccountForm, {
  type AdminAccountLabels,
} from '../../../../../src/forms/components/AdminAccountForm/AdminAccountForm.vue';

const labels: AdminAccountLabels = {
  nameLabel: 'Nom',
  namePlaceholder: 'Nom',
  surnameLabel: 'Cognoms',
  surnamePlaceholder: 'Cognoms',
  emailLabel: 'Correu',
  emailPlaceholder: 'admin@colla.cat',
  passwordLabel: 'Contrasenya',
  passwordPlaceholder: 'Contrasenya',
  passwordConfirmLabel: 'Confirmació',
  passwordConfirmPlaceholder: 'Repeteix la contrasenya',
};

describe('AdminAccountForm.vue', () => {
  it('validates fields, revalidates confirmation on password change, and applies server errors', async () => {
    const wrapper = mount(AdminAccountForm, {
      props: {
        name: '',
        surname: '',
        email: 'invalid-email',
        password: 'short',
        passwordConfirmation: 'other',
        labels,
      },
    });

    const vm = wrapper.vm as unknown as {
      validate: () => boolean;
      applyErrors: (errors: Record<string, string[]>) => boolean;
    };

    expect(vm.validate()).toBe(false);
    await wrapper.vm.$nextTick();

    await wrapper.find('#admin-name').setValue('Marc');
    await wrapper.find('#admin-email').setValue('marc@colla.cat');
    await wrapper.find('#admin-password').setValue('Secret123!');
    await wrapper.find('#admin-password-confirmation').setValue('Secret123!');
    await wrapper.setProps({
      name: 'Marc',
      email: 'marc@colla.cat',
      password: 'Secret123!',
      passwordConfirmation: 'Secret123!',
    });

    expect(vm.validate()).toBe(true);

    // Server error mapping
    expect(vm.applyErrors({ admin_email: ['Aquest correu ja existeix'] })).toBe(true);
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('Aquest correu ja existeix');
  });
});
