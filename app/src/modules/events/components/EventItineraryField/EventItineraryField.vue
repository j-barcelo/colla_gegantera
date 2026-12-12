<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { iconLocationOn, iconRemove, iconSchedule, type EventItineraryItem } from '@shared';
import { ref, toRaw, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  modelValue: EventItineraryItem[];
  idPrefix?: string;
  disabled?: boolean;
}

interface EditableItineraryRow extends EventItineraryItem {
  _key: number;
  timeTouched: boolean;
  titleTouched: boolean;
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
  timeTouched: false,
  titleTouched: false,
});

const rows = ref<EditableItineraryRow[]>([]);
let lastEmitted: EventItineraryItem[] | null = null;

watch(
  () => props.modelValue,
  (value) => {
    if (toRaw(value) === lastEmitted) return;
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

const formatTimeInput = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
};

const onTimeInput = (row: EditableItineraryRow, event: Event): void => {
  const target = event.target as HTMLInputElement;
  const formatted = formatTimeInput(target.value);
  row.time = formatted;
  target.value = formatted;
  emitUpdate();
};

const getTimeError = (row: EditableItineraryRow): string => {
  if (!row.timeTouched) return '';
  return row.time.trim() ? '' : t('events.createModal.itineraryTimeRequired');
};

const getTitleError = (row: EditableItineraryRow): string => {
  if (!row.titleTouched) return '';
  return row.title.trim() ? '' : t('events.createModal.itineraryTitleRequired');
};

const hasRowError = (row: EditableItineraryRow): boolean => Boolean(getTimeError(row) || getTitleError(row));

const validate = (): boolean => {
  let isValid = true;

  for (const row of rows.value) {
    const hasAnyValue = Boolean(row.time.trim() || row.title.trim() || row.location?.trim());
    if (!hasAnyValue) continue;

    row.timeTouched = true;
    row.titleTouched = true;
    if (!row.time.trim() || !row.title.trim()) {
      isValid = false;
    }
  }

  return isValid;
};

defineExpose({
  validate,
});
</script>

<template>
  <div class="c-event-itinerary-field">
    <div v-if="rows.length > 0" class="c-event-itinerary-field__list">
      <div
        v-for="(row, index) in rows"
        :key="row._key"
        class="c-event-itinerary-field__card"
        :class="{ 'c-event-itinerary-field__card--error': hasRowError(row) }"
      >
        <span v-if="getTimeError(row)" class="c-event-itinerary-field__error" role="alert">
          {{ getTimeError(row) }}
        </span>
        <div class="c-event-itinerary-field__row">
          <div class="c-event-itinerary-field__input-wrap">
            <label :for="`${idPrefix}-time-${row._key}`" class="u-visually-hidden">
              {{ t('events.createModal.itineraryTimeLabel') }}
            </label>
            <ion-icon :icon="iconSchedule" class="c-event-itinerary-field__icon" aria-hidden="true" />
            <input
              :id="`${idPrefix}-time-${row._key}`"
              :value="row.time"
              type="text"
              inputmode="numeric"
              maxlength="5"
              class="c-event-itinerary-field__input"
              data-testid="itinerary-time-input"
              aria-required="true"
              :aria-invalid="!!getTimeError(row)"
              :placeholder="t('events.createModal.itineraryTimePlaceholder')"
              :disabled="disabled"
              @blur="row.timeTouched = true"
              @input="onTimeInput(row, $event)"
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

        <span v-if="getTitleError(row)" class="c-event-itinerary-field__error" role="alert">
          {{ getTitleError(row) }}
        </span>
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
            :aria-invalid="!!getTitleError(row)"
            :placeholder="t('events.createModal.itineraryTitlePlaceholder')"
            :disabled="disabled"
            @blur="row.titleTouched = true"
            @input="emitUpdate"
          />
          <span class="c-event-itinerary-field__required" aria-hidden="true">*</span>
        </div>

        <div class="c-event-itinerary-field__input-wrap c-event-itinerary-field__input-wrap--no-border">
          <label :for="`${idPrefix}-location-${row._key}`" class="u-visually-hidden">
            {{ t('events.createModal.itineraryLocationPlaceholder') }}
          </label>
          <ion-icon :icon="iconLocationOn" class="c-event-itinerary-field__icon" aria-hidden="true" />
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
