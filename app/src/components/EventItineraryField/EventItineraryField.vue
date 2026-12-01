<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { iconRemove, type EventItineraryItem } from '@shared';
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  modelValue: EventItineraryItem[];
  idPrefix?: string;
  disabled?: boolean;
}

interface EditableItineraryRow extends EventItineraryItem {
  _key: number;
}

const props = withDefaults(defineProps<Props>(), {
  idPrefix: 'event-itinerary',
  disabled: false,
});

const emit = defineEmits<{
  'update:modelValue': [items: EventItineraryItem[]];
}>();

const { t } = useI18n();

let nextRowKey = 0;
const createRow = (item?: Partial<EventItineraryItem>): EditableItineraryRow => ({
  _key: ++nextRowKey,
  time: item?.time ?? '',
  title: item?.title ?? '',
  location: item?.location ?? '',
});

const rows = ref<EditableItineraryRow[]>([]);
let lastEmitted: EventItineraryItem[] | null = null;

watch(
  () => props.modelValue,
  (value) => {
    if (value === lastEmitted) return;
    rows.value = value.map((item) => createRow(item));
  },
  { immediate: true },
);

const emitUpdate = (): void => {
  const next: EventItineraryItem[] = rows.value.map(({ time, title, location }) => ({ time, title, location }));
  lastEmitted = next;
  emit('update:modelValue', next);
};

const addRow = (): void => {
  rows.value = [...rows.value, createRow()];
  emitUpdate();
};

const removeRow = (index: number): void => {
  rows.value = rows.value.filter((_, idx) => idx !== index);
  emitUpdate();
};
</script>

<template>
  <div class="c-event-itinerary-field">
    <div v-if="rows.length > 0" class="c-event-itinerary-field__list">
      <div v-for="(row, index) in rows" :key="row._key" class="c-event-itinerary-field__card">
        <div class="c-event-itinerary-field__row">
          <div class="c-event-itinerary-field__input-wrap">
            <label :for="`${idPrefix}-time-${row._key}`" class="u-visually-hidden">
              {{ t('events.createModal.itineraryTimePlaceholder') }}
            </label>
            <input
              :id="`${idPrefix}-time-${row._key}`"
              v-model="row.time"
              type="text"
              class="c-event-itinerary-field__input"
              data-testid="itinerary-time-input"
              aria-required="true"
              :placeholder="t('events.createModal.itineraryTimePlaceholder')"
              :disabled="disabled"
              @input="emitUpdate"
            />
            <span class="c-event-itinerary-field__required" aria-hidden="true">*</span>
          </div>
          <button
            type="button"
            class="c-event-itinerary-field__remove-btn"
            data-testid="remove-itinerary-btn"
            :aria-label="t('events.createModal.removeItineraryAriaLabel', { index: index + 1 })"
            :disabled="disabled"
            @click="removeRow(index)"
          >
            <ion-icon :icon="iconRemove" aria-hidden="true" />
          </button>
        </div>

        <div class="c-event-itinerary-field__input-wrap">
          <label :for="`${idPrefix}-title-${row._key}`" class="u-visually-hidden">
            {{ t('events.createModal.itineraryTitlePlaceholder') }}
          </label>
          <input
            :id="`${idPrefix}-title-${row._key}`"
            v-model="row.title"
            type="text"
            class="c-event-itinerary-field__input"
            data-testid="itinerary-title-input"
            aria-required="true"
            :placeholder="t('events.createModal.itineraryTitlePlaceholder')"
            :disabled="disabled"
            @input="emitUpdate"
          />
          <span class="c-event-itinerary-field__required" aria-hidden="true">*</span>
        </div>

        <div class="c-event-itinerary-field__input-wrap">
          <label :for="`${idPrefix}-location-${row._key}`" class="u-visually-hidden">
            {{ t('events.createModal.itineraryLocationPlaceholder') }}
          </label>
          <input
            :id="`${idPrefix}-location-${row._key}`"
            v-model="row.location"
            type="text"
            class="c-event-itinerary-field__input"
            data-testid="itinerary-location-input"
            :placeholder="t('events.createModal.itineraryLocationPlaceholder')"
            :disabled="disabled"
            @input="emitUpdate"
          />
        </div>
      </div>
    </div>

    <button
      type="button"
      class="c-event-itinerary-field__add-btn"
      data-testid="add-itinerary-btn"
      :disabled="disabled"
      @click="addRow"
    >
      {{ t('events.createModal.addItineraryItem') }}
    </button>
  </div>
</template>

<style lang="scss" src="./EventItineraryField.scss"></style>
