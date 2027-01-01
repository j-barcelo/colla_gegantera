import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import DatabaseConfigForm, {
  type DatabaseConfigLabels,
} from '../../../../../src/forms/components/DatabaseConfigForm/DatabaseConfigForm.vue';

const labels: DatabaseConfigLabels = {
  groupTitle: 'Base de dades',
  connectionLabel: 'Motor',
  mysqlLabel: 'MySQL',
  mysqlNote: 'Recomanat',
  pgsqlLabel: 'PostgreSQL',
  sqliteLabel: 'SQLite',
  hostLabel: 'Host',
  hostPlaceholder: '127.0.0.1',
  portLabel: 'Port',
  portPlaceholder: '3306',
  databaseLabel: 'Base de dades',
  databasePlaceholder: 'colla',
  usernameLabel: 'Usuari',
  usernamePlaceholder: 'root',
  passwordLabel: 'Contrasenya',
  passwordPlaceholder: 'secret',
};

describe('DatabaseConfigForm.vue', () => {
  it('toggles server fields by connection type, updates default port, and validates', async () => {
    const wrapper = mount(DatabaseConfigForm, {
      props: {
        connection: 'mysql',
        host: '',
        port: '3306',
        database: '',
        username: '',
        password: '',
        labels,
      },
    });

    expect(wrapper.find('#db-host').exists()).toBe(true);

    const vm = wrapper.vm as unknown as {
      validate: () => boolean;
      applyErrors: (errors: Record<string, string[]>) => boolean;
    };
    expect(vm.validate()).toBe(false);

    // Switching mysql -> pgsql switches port 3306 -> 5432
    await wrapper.find('#db-connection').setValue('pgsql');
    expect(wrapper.emitted('update:connection')?.[0]).toEqual(['pgsql']);
    expect(wrapper.emitted('update:port')?.[0]).toEqual(['5432']);

    // Switching back pgsql -> mysql switches port 5432 -> 3306
    await wrapper.setProps({ connection: 'pgsql', port: '5432' });
    await wrapper.find('#db-connection').setValue('mysql');
    expect(wrapper.emitted('update:port')?.[1]).toEqual(['3306']);

    // Switching to sqlite hides server inputs
    await wrapper.setProps({ connection: 'sqlite' });
    expect(wrapper.find('#db-host').exists()).toBe(false);
    expect(vm.validate()).toBe(true);

    // Applying server errors
    await wrapper.setProps({ connection: 'mysql' });
    expect(vm.applyErrors({ db_host: ['No es pot connectar'] })).toBe(true);
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('No es pot connectar');
  });
});
