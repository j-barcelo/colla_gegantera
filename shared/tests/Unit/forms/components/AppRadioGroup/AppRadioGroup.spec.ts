import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AppRadioGroup from '../../../../../src/forms/components/AppRadioGroup/AppRadioGroup.vue';

describe('AppRadioGroup.vue', () => {
  const options = [
    { value: 'sendmail', label: 'Sendmail', note: 'Recomanat' },
    { value: 'smtp', label: 'SMTP' },
  ];

  it('renders options with notes, applies variant class, and updates v-model', async () => {
    const wrapper = mount(AppRadioGroup, {
      props: {
        name: 'mailer',
        idPrefix: 'mail',
        variant: 'dark',
        modelValue: 'sendmail',
        options,
      },
    });

    expect(wrapper.classes()).toContain('c-radio-group--dark');
    expect(wrapper.find('.c-radio-group__note').text()).toBe('(Recomanat)');

    const smtpInput = wrapper.find('#mail-smtp');
    await smtpInput.setValue(true);

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['smtp']);
  });

  it('uses name as idPrefix fallback and disables inputs when disabled', () => {
    const wrapper = mount(AppRadioGroup, {
      props: {
        name: 'driver',
        modelValue: 'smtp',
        disabled: true,
        options,
      },
    });

    expect(wrapper.find('#driver-smtp').attributes('disabled')).toBeDefined();
  });
});
