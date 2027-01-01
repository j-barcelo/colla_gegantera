import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ProfileSecurity from '@/modules/profile/components/ProfileSecurity/ProfileSecurity.vue';

describe('ProfileSecurity.vue', () => {
  const mountProfileSecurity = (props = {}) =>
    mount(ProfileSecurity, {
      props,
      global: {
        stubs: {
          AppButton: {
            name: 'AppButton',
            template:
              '<button :data-testid="$attrs[\'data-testid\']" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
            props: ['disabled'],
          },
        },
      },
    });

  it('renders modify password button and emits changePassword on click', async () => {
    const wrapper = mountProfileSecurity();

    const button = wrapper.find('[data-testid="change-password-btn"]');
    expect(button.exists()).toBe(true);

    await button.trigger('click');
    expect(wrapper.emitted('changePassword')).toBeTruthy();
  });

  it('renders preferences language select below password button and emits changeLocale', async () => {
    const wrapper = mountProfileSecurity({
      showLanguage: true,
      selectedLocale: 'default',
      localeOptions: [
        { value: 'default', label: 'Per defecte', note: 'Català' },
        { value: 'ca', label: 'Català' },
        { value: 'es', label: 'Español' },
      ],
    });

    const select = wrapper.findComponent({ name: 'SettingsSelectRow' });
    expect(select.exists()).toBe(true);
    expect(select.props('modelValue')).toBe('default');

    select.vm.$emit('update:modelValue', 'es');
    expect(wrapper.emitted('changeLocale')).toEqual([['es']]);
  });
});
