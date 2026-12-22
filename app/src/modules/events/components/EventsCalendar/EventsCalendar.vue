<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import {
  AppButton,
  AppCalendar,
  formatCompactEventDate,
  formatDateKeyLabel,
  getMonthLabels,
  iconChevronLeft,
  iconChevronRight,
  iconClose,
  iconLocationOnFilled,
  parseMonthKey,
  toLocalDateKey,
  toMonthKey,
  useOverlayClose,
  type EventItem,
} from '@shared';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

interface Props {
  items?: EventItem[];
  isLoading?: boolean;
  error?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  isLoading: false,
  error: null,
});

const emit = defineEmits<{
  (e: 'select-event', item: EventItem): void;
  (e: 'month-change', monthKey: string): void;
  (e: 'retry'): void;
}>();

const { t, locale } = useI18n();
const calendarHeaderRef = ref<HTMLElement | null>(null);
const now = new Date();
const monthKey = ref(toMonthKey(now.getFullYear(), now.getMonth()));
const selectedDate = ref('');
const isMonthPickerOpen = ref(false);
const pickerYear = ref(now.getFullYear());

watch(monthKey, (nextMonth) => {
  if (selectedDate.value && !selectedDate.value.startsWith(nextMonth)) {
    selectedDate.value = '';
  }
  emit('month-change', nextMonth);
});

const eventsByDate = computed(() => {
  const sorted = [...props.items].sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime());
  const map = new Map<string, EventItem[]>();

  for (const event of sorted) {
    const key = toLocalDateKey(event.start_date);
    if (!key) continue;
    const list = map.get(key);
    if (list) {
      list.push(event);
    } else {
      map.set(key, [event]);
    }
  }

  return map;
});

const eventDates = computed(() => Array.from(eventsByDate.value.keys()));
const monthLabels = computed(() => getMonthLabels(locale.value));
const currentMonth = computed(() => parseMonthKey(monthKey.value));

const visibleEvents = computed(() => {
  let matching: EventItem[];

  if (selectedDate.value) {
    matching = eventsByDate.value.get(selectedDate.value) ?? [];
  } else {
    matching = [];
    for (const [key, list] of eventsByDate.value) {
      if (key.startsWith(monthKey.value)) {
        matching.push(...list);
      }
    }
  }

  return matching.map((event) => ({
    raw: event,
    ...formatCompactEventDate(event.start_date, locale.value),
  }));
});

const selectedDateLabel = computed(() =>
  selectedDate.value ? formatDateKeyLabel(selectedDate.value, locale.value) : '',
);

const toggleMonthPicker = (): void => {
  pickerYear.value = currentMonth.value.year;
  isMonthPickerOpen.value = !isMonthPickerOpen.value;
};

const closeMonthPicker = (): void => {
  isMonthPickerOpen.value = false;
};

const selectMonth = (monthIndex: number): void => {
  monthKey.value = toMonthKey(pickerYear.value, monthIndex);
  closeMonthPicker();
};

const clearDayFilter = (): void => {
  selectedDate.value = '';
};

useOverlayClose(calendarHeaderRef, isMonthPickerOpen, closeMonthPicker);
</script>

<template>
  <section class="c-events-calendar" :aria-label="t('events.calendar.ariaLabel')">
    <div ref="calendarHeaderRef" class="c-events-calendar__calendar-wrap">
      <AppCalendar
        v-model="selectedDate"
        v-model:month-key="monthKey"
        :event-dates="eventDates"
        :locale="locale"
        :prev-month-label="t('common.prevMonth')"
        :next-month-label="t('common.nextMonth')"
        :select-month-year-label="t('common.selectMonthYear')"
        @header-click="toggleMonthPicker"
      />

      <div v-if="isMonthPickerOpen" class="c-events-calendar__picker" data-testid="month-year-picker">
        <div class="c-events-calendar__picker-year-row">
          <button
            type="button"
            class="c-events-calendar__picker-year-btn"
            :aria-label="t('common.prevYear')"
            @click="pickerYear -= 1"
          >
            <ion-icon class="c-events-calendar__picker-year-icon" :icon="iconChevronLeft" aria-hidden="true" />
          </button>

          <span class="c-events-calendar__picker-year">{{ pickerYear }}</span>

          <button
            type="button"
            class="c-events-calendar__picker-year-btn"
            :aria-label="t('common.nextYear')"
            @click="pickerYear += 1"
          >
            <ion-icon class="c-events-calendar__picker-year-icon" :icon="iconChevronRight" aria-hidden="true" />
          </button>
        </div>

        <div class="c-events-calendar__picker-months">
          <button
            v-for="(label, index) in monthLabels"
            :key="label"
            type="button"
            class="c-events-calendar__picker-month"
            :class="{
              'c-events-calendar__picker-month--active':
                pickerYear === currentMonth.year && index === currentMonth.month,
            }"
            @click="selectMonth(index)"
          >
            {{ label }}
          </button>
        </div>
      </div>
    </div>

    <div class="c-events-calendar__panel">
      <div v-if="selectedDate" class="c-events-calendar__filter-bar">
        <button
          type="button"
          class="c-events-calendar__filter-chip"
          data-testid="clear-day-filter"
          :aria-label="t('events.calendar.clearDayFilterAriaLabel')"
          @click="clearDayFilter"
        >
          <span>
            {{ t('events.calendar.dayFilterPrefix') }}
            <strong class="c-events-calendar__filter-date">{{ selectedDateLabel }}</strong>
          </span>
          <ion-icon class="c-events-calendar__filter-close" :icon="iconClose" aria-hidden="true" />
        </button>
      </div>

      <output v-if="isLoading && visibleEvents.length === 0" class="c-events-calendar__status">
        {{ t('events.loading') }}
      </output>

      <div v-else-if="error && visibleEvents.length === 0" class="c-events-calendar__status" role="alert">
        <p class="c-events-calendar__error-msg">{{ error }}</p>
        <AppButton type="button" variant="outline-primary" @click="emit('retry')">
          {{ t('events.retry') }}
        </AppButton>
      </div>

      <p v-else-if="visibleEvents.length === 0" class="c-events-calendar__status">
        {{ selectedDate ? t('events.calendar.emptyDay') : t('events.calendar.emptyMonth') }}
      </p>

      <ul v-else class="c-events-calendar__list">
        <li v-for="entry in visibleEvents" :key="entry.raw.id">
          <button
            type="button"
            class="c-events-calendar__item"
            data-testid="calendar-event-item"
            @click="emit('select-event', entry.raw)"
          >
            <span class="c-events-calendar__when">
              <span class="c-events-calendar__date">
                <span class="c-events-calendar__weekday">{{ entry.weekdayShort }}</span>
                <strong class="c-events-calendar__day">{{ entry.dayNumber }}</strong>
              </span>
              <span class="c-events-calendar__time">{{ entry.time }}</span>
            </span>

            <span class="c-events-calendar__info">
              <span v-if="entry.raw.location" class="c-events-calendar__location">
                <ion-icon class="c-events-calendar__location-icon" :icon="iconLocationOnFilled" aria-hidden="true" />
                <span>{{ entry.raw.location }}</span>
              </span>
              <strong class="c-events-calendar__title">{{ entry.raw.title }}</strong>
            </span>
          </button>
        </li>
      </ul>
    </div>
  </section>
</template>

<style lang="scss" src="./EventsCalendar.scss"></style>
