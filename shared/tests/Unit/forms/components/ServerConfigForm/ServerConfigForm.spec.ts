import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ServerConfigForm, {
  type ServerConfigLabels,
} from '../../../../../src/forms/components/ServerConfigForm/ServerConfigForm.vue';

const labels: ServerConfigLabels = {
  serverGroup: 'Servidor',
  appUrlLabel: 'URL',
  appUrlPlaceholder: 'https://colla.cat',
  mailGroup: 'Correu',
  mailHint: 'Configura el correu',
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

describe('ServerConfigForm.vue', () => {
  it('validates appUrl and nested mailConfig, and delegates applyErrors', async () => {
    const wrapper = mount(ServerConfigForm, {
      props: {
        appUrl: 'not-a-url',
        mailMailer: 'smtp',
        mailHost: '',
        mailPort: '587',
        mailScheme: 'smtp',
        mailUsername: '',
        mailPassword: '',
        mailFromAddress: '',
        labels,
      },
    });

    const vm = wrapper.vm as unknown as {
      validate: () => boolean;
      applyErrors: (errors: Record<string, string[]>) => boolean;
    };

    expect(vm.validate()).toBe(false);

    await wrapper.setProps({
      appUrl: 'https://colla.cat',
      mailHost: 'smtp.colla.cat',
      mailFromAddress: 'hola@colla.cat',
    });
    expect(vm.validate()).toBe(true);

    expect(vm.applyErrors({ app_url: ['URL invàlida'] })).toBe(true);
    expect(vm.applyErrors({ mail_host: ['Host invàlid'] })).toBe(true);
    expect(vm.applyErrors({ unrelated: ['Ignored'] })).toBe(false);
  });
});
