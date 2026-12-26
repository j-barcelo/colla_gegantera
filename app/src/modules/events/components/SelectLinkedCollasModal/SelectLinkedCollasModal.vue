<script setup lang="ts">
import CollaListItem from '@/core/components/CollaListItem/CollaListItem.vue';
import ModalActionFooter from '@/core/components/ModalActionFooter/ModalActionFooter.vue';
import SafeAreaStrip from '@/core/components/SafeAreaStrip/SafeAreaStrip.vue';
import { useModalSystemBars } from '@/core/composables/useModalSystemBars';
import { SYSTEM_BAR_THEMES } from '@/core/services/systemBars';
import { IonContent, IonIcon, IonModal } from '@ionic/vue';
import { AppCheckbox, iconClose, type TrustedColla } from '@shared';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  isOpen: boolean;
  collas: TrustedColla[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:isOpen': [value: boolean];
  confirm: [selectedIds: number[]];
}>();

const { t } = useI18n();
useModalSystemBars(() => props.isOpen, 'select-linked-collas-modal', SYSTEM_BAR_THEMES.lightBars);

const draftIds = ref<number[]>([]);

const allSelected = computed(
  () => props.collas.length > 0 && draftIds.value.length === props.collas.length,
);
const someSelected = computed(() => draftIds.value.length > 0 && !allSelected.value);

watch(
  () => props.isOpen,
  (open) => {
    if (open) draftIds.value = [];
  },
);

const toggleColla = (collaId: number): void => {
  if (draftIds.value.includes(collaId)) {
    draftIds.value = draftIds.value.filter((id) => id !== collaId);
  } else {
    draftIds.value = [...draftIds.value, collaId];
  }
};

const handleToggleAll = (selectAll: boolean): void => {
  draftIds.value = selectAll ? props.collas.map((colla) => colla.id) : [];
};

const handleClose = (): void => {
  emit('update:isOpen', false);
};

const handleConfirm = (): void => {
  emit('confirm', [...draftIds.value]);
  handleClose();
};
</script>

<template>
  <ion-modal :is-open="isOpen" class="c-select-linked-collas-modal" @did-dismiss="handleClose">
    <SafeAreaStrip position="top" variant="light" />

    <ion-content class="c-select-linked-collas-modal__content">
      <div class="c-select-linked-collas-modal__inner">
        <header class="c-select-linked-collas-modal__header">
          <div class="c-select-linked-collas-modal__header-top">
            <h2 class="c-select-linked-collas-modal__title">{{ t('events.createModal.linkedCollesPickerHeader') }}</h2>
            <button
              type="button"
              class="c-select-linked-collas-modal__close-btn"
              data-testid="close-collas-picker-btn"
              :aria-label="t('common.close')"
              @click="handleClose"
            >
              <ion-icon :icon="iconClose" aria-hidden="true" />
            </button>
          </div>

          <div class="c-select-linked-collas-modal__subbar">
            <AppCheckbox
              id="select-all-collas-toggle"
              :model-value="allSelected"
              :indeterminate="someSelected"
              :label="
                allSelected
                  ? t('events.createModal.linkedCollesDeselectAll')
                  : t('events.createModal.linkedCollesSelectAll')
              "
              data-testid="toggle-all-collas-btn"
              @update:model-value="handleToggleAll"
            />
            <span class="c-select-linked-collas-modal__counter">
              <strong class="c-select-linked-collas-modal__count-value">{{ draftIds.length }}</strong>
              / {{ collas.length }}
            </span>
          </div>
        </header>

        <section class="c-select-linked-collas-modal__list-section">
          <ul class="c-select-linked-collas-modal__list">
            <li v-for="colla in collas" :key="colla.id" class="c-select-linked-collas-modal__item">
              <CollaListItem :colla="colla" :for-id="`pick-colla-${colla.id}`">
                <template #leading>
                  <AppCheckbox
                    :id="`pick-colla-${colla.id}`"
                    :model-value="draftIds.includes(colla.id)"
                    variant="light"
                    :data-testid="`pick-colla-${colla.id}`"
                    @update:model-value="toggleColla(colla.id)"
                  />
                </template>
              </CollaListItem>
            </li>
          </ul>
        </section>

        <ModalActionFooter
          submit-type="button"
          :submit-label="t('events.createModal.linkedCollesConfirmAction')"
          cancel-test-id="cancel-collas-picker-btn"
          submit-test-id="confirm-collas-picker-btn"
          @cancel="handleClose"
          @submit="handleConfirm"
        />
      </div>
    </ion-content>

    <SafeAreaStrip position="bottom" variant="primary" />
  </ion-modal>
</template>

<style lang="scss" src="./SelectLinkedCollasModal.scss"></style>
