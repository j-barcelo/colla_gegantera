<script setup lang="ts">
import { IonIcon, IonSpinner } from '@ionic/vue';
import { iconCheck, t } from '@shared';

interface Props {
  submitLabel?: string;
  submitIcon?: string;
  cancelLabel?: string;
  submitType?: 'submit' | 'button';
  isLoading?: boolean;
  hideCancel?: boolean;
  hideSubmit?: boolean;
  variant?: 'primary' | 'dark' | 'light';
  layout?: 'default' | 'wide' | 'column';
  cancelTestId?: string;
  submitTestId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  submitLabel: '',
  submitIcon: iconCheck,
  cancelLabel: '',
  submitType: 'submit',
  isLoading: false,
  hideCancel: false,
  hideSubmit: false,
  variant: 'primary',
  layout: 'default',
  cancelTestId: 'cancel-btn',
  submitTestId: 'save-btn',
});

const emit = defineEmits<{
  cancel: [];
  submit: [];
}>();


const handleSubmitClick = (): void => {
  if (props.submitType === 'button') emit('submit');
};
</script>

<template>
  <footer
    class="c-modal-action-footer"
    :class="[
      `c-modal-action-footer--${props.variant}`,
      props.layout !== 'default' ? `c-modal-action-footer--${props.layout}` : '',
      props.hideCancel || props.hideSubmit ? 'c-modal-action-footer--single' : '',
    ]"
  >
    <button
      v-if="!props.hideCancel"
      type="button"
      class="c-modal-action-footer__cancel-btn"
      :data-testid="props.cancelTestId"
      :disabled="props.isLoading"
      @click="emit('cancel')"
    >
      {{ props.cancelLabel || t('common.cancel') }}
    </button>

    <button
      v-if="!props.hideSubmit"
      :type="props.submitType"
      class="c-modal-action-footer__submit-btn"
      :data-testid="props.submitTestId"
      :disabled="props.isLoading"
      @click="handleSubmitClick"
    >
      <ion-spinner v-if="props.isLoading" name="crescent" />
      <ion-icon v-else-if="props.submitIcon" :icon="props.submitIcon" aria-hidden="true" />
      <span>{{ props.submitLabel }}</span>
    </button>
  </footer>
</template>

<style lang="scss" src="./ModalActionFooter.scss"></style>
