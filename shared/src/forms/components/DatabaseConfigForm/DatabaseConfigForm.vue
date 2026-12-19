<script setup lang="ts">
import { computed } from 'vue';
import { useForm } from '../../composables/useForm';
import { validators } from '../../utils/validators';
import AppInput from '../AppInput/AppInput.vue';
import AppSelect from '../AppSelect/AppSelect.vue';

export interface DatabaseConfigLabels {
  groupTitle: string;
  connectionLabel: string;
  mysqlLabel: string;
  mysqlNote: string;
  pgsqlLabel: string;
  sqliteLabel: string;
  hostLabel: string;
  hostPlaceholder: string;
  portLabel: string;
  portPlaceholder: string;
  databaseLabel: string;
  databasePlaceholder: string;
  usernameLabel: string;
  usernamePlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
}

interface Props {
  idPrefix?: string;
  disabled?: boolean;
  labels: DatabaseConfigLabels;
}

const props = withDefaults(defineProps<Props>(), {
  idPrefix: 'db',
  disabled: false,
});

const connection = defineModel<string>('connection', { required: true });
const host = defineModel<string>('host', { required: true });
const port = defineModel<string>('port', { required: true });
const database = defineModel<string>('database', { required: true });
const username = defineModel<string>('username', { required: true });
const password = defineModel<string>('password', { required: true });

const requiresServer = computed(() => connection.value === 'mysql' || connection.value === 'pgsql');

const connectionOptions = computed(() => [
  { value: 'mysql', label: props.labels.mysqlLabel, note: props.labels.mysqlNote },
  { value: 'pgsql', label: props.labels.pgsqlLabel },
  { value: 'sqlite', label: props.labels.sqliteLabel },
]);

const { errors, registerInput, validate, applyFieldErrors } = useForm([
  'db_host',
  'db_port',
  'db_database',
  'db_username',
  'db_password',
] as const);

const validateRequired = validators.required();

const onConnectionChange = (value: string): void => {
  connection.value = value;

  if (port.value === '3306' || port.value === '5432') {
    port.value = value === 'pgsql' ? '5432' : '3306';
  }
};

const applyErrors = (source: Record<string, string[]>): boolean => applyFieldErrors(source);

defineExpose({
  validate,
  applyErrors,
});
</script>

<template>
  <fieldset class="o-form-group">
    <legend class="o-form-group__title">{{ labels.groupTitle }}</legend>

    <AppSelect
      :id="`${idPrefix}-connection`"
      name="db_connection"
      :model-value="connection"
      :label="labels.connectionLabel"
      :options="connectionOptions"
      :disabled="disabled"
      @update:model-value="onConnectionChange"
    />

    <template v-if="requiresServer">
      <AppInput
        :id="`${idPrefix}-host`"
        :ref="registerInput('db_host')"
        v-model="host"
        v-model:error="errors.db_host"
        type="text"
        name="db_host"
        :label="labels.hostLabel"
        :placeholder="labels.hostPlaceholder"
        floating-label
        :disabled="disabled"
        :validator="validateRequired"
      />

      <AppInput
        :id="`${idPrefix}-port`"
        :ref="registerInput('db_port')"
        v-model="port"
        v-model:error="errors.db_port"
        type="number"
        name="db_port"
        :label="labels.portLabel"
        :placeholder="labels.portPlaceholder"
        floating-label
        :disabled="disabled"
        :validator="validateRequired"
      />

      <AppInput
        :id="`${idPrefix}-database`"
        :ref="registerInput('db_database')"
        v-model="database"
        v-model:error="errors.db_database"
        type="text"
        name="db_database"
        :label="labels.databaseLabel"
        :placeholder="labels.databasePlaceholder"
        floating-label
        :disabled="disabled"
        :validator="validateRequired"
      />

      <AppInput
        :id="`${idPrefix}-username`"
        :ref="registerInput('db_username')"
        v-model="username"
        v-model:error="errors.db_username"
        type="text"
        name="db_username"
        :label="labels.usernameLabel"
        :placeholder="labels.usernamePlaceholder"
        floating-label
        :disabled="disabled"
        :validator="validateRequired"
      />

      <AppInput
        :id="`${idPrefix}-password`"
        :ref="registerInput('db_password')"
        v-model="password"
        v-model:error="errors.db_password"
        type="password"
        name="db_password"
        :label="labels.passwordLabel"
        :placeholder="labels.passwordPlaceholder"
        floating-label
        :disabled="disabled"
      />
    </template>
  </fieldset>
</template>
