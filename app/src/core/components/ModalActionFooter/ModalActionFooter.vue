<script setup lang="ts">
import { IonIcon, IonSpinner } from '@ionic/vue';
import { iconCheck } from '@shared';
import { useI18n } from 'vue-i18n';

interface Props {
  submitLabel: string;
  submitIcon?: string;
  cancelLabel?: string;
  submitType?: 'submit' | 'button';
  isLoading?: boolean;
  variant?: 'primary' | 'dark';
  cancelTestId?: string;
  submitTestId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  submitIcon: iconCheck,
  cancelLabel: '',
  submitType: 'submit',
  isLoading: false,
  variant: 'primary',
  cancelTestId: 'cancel-btn',
  submitTestId: 'save-btn',
});

const emit = defineEmits<{
  cancel: [];
  submit: [];
}>();

const { t } = useI18n();

const handleSubmitClick = (): void => {
  if (props.submitType === 'button') emit('submit');
};
</script>

<template>
  <footer class="c-modal-action-footer" :class="`c-modal-action-footer--${props.variant}`">
    <button
      type="button"
      class="c-modal-action-footer__cancel-btn"
      :data-testid="props.cancelTestId"
      :disabled="props.isLoading"
      @click="emit('cancel')"
    >
      {{ props.cancelLabel || t('common.cancel') }}
    </button>

    <button
      :type="props.submitType"
      class="c-modal-action-footer__submit-btn"
      :data-testid="props.submitTestId"
      :disabled="props.isLoading"
      @click="handleSubmitClick"
    >
      <ion-spinner v-if="props.isLoading" name="crescent" />
      <ion-icon v-else :icon="props.submitIcon" aria-hidden="true" />
      <span>{{ props.submitLabel }}</span>
    </button>
  </footer>
</template>

<style lang="scss" src="./ModalActionFooter.scss"></style>
