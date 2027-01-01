import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MailConfigForm, {
  type MailConfigLabels,
} from '../../../../../src/forms/components/MailConfigForm/MailConfigForm.vue';

const labels: MailConfigLabels = {
  sendmailOption: 'Sendmail',
  sendmailNote: 'Local',
  smtpOption: 'SMTP',
  smtpNote: 'Extern',
  hostLabel: 'Host',
  hostPlaceholder: 'smtp.exemple.cat',
  portLabel: 'Port',
  portPlaceholder: '587',
  schemeLabel: 'Xifratge',
  schemeStarttls: 'STARTTLS',
  schemeStarttlsNote: '587',
  schemeSsl: 'SSL/TLS',
  schemeSslNote: '465',
  schemeNone: 'Cap',
  usernameLabel: 'Usuari',
  usernamePlaceholder: 'user',
  passwordLabel: 'Contrasenya',
  passwordPlaceholder: 'pass',
  fromLabel: 'Remitent',
  fromPlaceholder: 'noreply@colla.cat',
};

describe('MailConfigForm.vue', () => {
  it('hides SMTP fields for sendmail and shows/validates them for smtp', async () => {
    const wrapper = mount(MailConfigForm, {
      props: {
        mailer: 'sendmail',
        host: '',
        port: '587',
        scheme: 'smtp',
        username: '',
        password: '',
        fromAddress: '',
        labels,
      },
    });

    expect(wrapper.find('#mail-host').exists()).toBe(false);

    await wrapper.setProps({ mailer: 'smtp' });
    expect(wrapper.find('#mail-host').exists()).toBe(true);

    const vm = wrapper.vm as unknown as {
      validate: () => boolean;
      applyErrors: (errors: Record<string, string[]>) => boolean;
    };

    expect(vm.validate()).toBe(false);

    // Changing scheme to smtps updates default port 587 -> 465
    await wrapper.find('#mail-scheme').setValue('smtps');
    expect(wrapper.emitted('update:scheme')?.[0]).toEqual(['smtps']);
    expect(wrapper.emitted('update:port')?.[0]).toEqual(['465']);

    // Changing back from 465 -> 587
    await wrapper.setProps({ port: '465', scheme: 'smtps' });
    await wrapper.find('#mail-scheme').setValue('smtp');
    expect(wrapper.emitted('update:port')?.[1]).toEqual(['587']);

    // Server errors including extra keys (mail_mailer / mail_scheme)
    expect(vm.applyErrors({ mail_host: ['Host invàlid'] })).toBe(true);
    expect(vm.applyErrors({ mail_scheme: ['Esquema invàlid'] })).toBe(true);
  });
});
