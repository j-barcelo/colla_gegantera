<script setup lang="ts">
import { t } from '../../modules/i18n/instance';
import { computed, watch } from 'vue';
import { pathChevronLeft, pathChevronRight } from '../../core/icons';
import {
  buildMonthGrid,
  formatMonthHeader,
  getWeekdayLabels,
  parseMonthKey,
  toMonthKey,
  type CalendarDay,
} from '../../core/utils/date';

interface Props {
  eventDates?: readonly string[];
  locale?: string;
  prevMonthLabel?: string;
  nextMonthLabel?: string;
  selectMonthYearLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  eventDates: () => [],
  locale: 'ca-ES',
  prevMonthLabel: '',
  nextMonthLabel: '',
  selectMonthYearLabel: '',
});

const emit = defineEmits<{
  (e: 'header-click'): void;
}>();

const selectedDate = defineModel<string>({ default: '' });
const monthKey = defineModel<string>('monthKey', { default: '' });

const viewDate = computed(() => parseMonthKey(monthKey.value || selectedDate.value));

if (!monthKey.value) {
  monthKey.value = toMonthKey(viewDate.value.year, viewDate.value.month);
}

const setViewMonth = (year: number, month: number): void => {
  monthKey.value = toMonthKey(year, month);
};

watch(selectedDate, (nextKey) => {
  if (!nextKey) return;
  const parsed = parseMonthKey(nextKey);
  if (parsed.year !== viewDate.value.year || parsed.month !== viewDate.value.month) {
    setViewMonth(parsed.year, parsed.month);
  }
});

const eventDateSet = computed(() => new Set(props.eventDates));
const weekdays = computed(() => getWeekdayLabels(props.locale));
const monthHeader = computed(() => formatMonthHeader(viewDate.value.year, viewDate.value.month, props.locale));
const days = computed(() => buildMonthGrid(viewDate.value.year, viewDate.value.month));

const navigateMonth = (delta: number): void => {
  const next = new Date(viewDate.value.year, viewDate.value.month + delta, 1);
  setViewMonth(next.getFullYear(), next.getMonth());
};

const selectDay = (cell: CalendarDay): void => {
  selectedDate.value = selectedDate.value === cell.key ? '' : cell.key;
};
</script>

<template>
  <div class="c-calendar">
    <div class="c-calendar__header">
      <button
        type="button"
        class="c-calendar__nav-btn"
        data-testid="calendar-prev-month"
        :aria-label="prevMonthLabel || t('common.prevMonth')"
        @click="navigateMonth(-1)"
      >
        <svg class="c-calendar__nav-icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
          <path :d="pathChevronLeft" />
        </svg>
      </button>

      <button
        type="button"
        class="c-calendar__title-btn"
        data-testid="calendar-month-picker-toggle"
        :aria-label="selectMonthYearLabel || t('common.selectMonthYear')"
        @click="emit('header-click')"
      >
        <span class="c-calendar__month">{{ monthHeader.monthName }}</span>
        <span class="c-calendar__year">{{ monthHeader.year }}</span>
      </button>

      <button
        type="button"
        class="c-calendar__nav-btn"
        data-testid="calendar-next-month"
        :aria-label="nextMonthLabel || t('common.nextMonth')"
        @click="navigateMonth(1)"
      >
        <svg class="c-calendar__nav-icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
          <path :d="pathChevronRight" />
        </svg>
      </button>
    </div>

    <div class="c-calendar__weekdays" aria-hidden="true">
      <span v-for="weekday in weekdays" :key="weekday" class="c-calendar__weekday">
        {{ weekday }}
      </span>
    </div>

    <div class="c-calendar__grid">
      <button
        v-for="cell in days"
        :key="cell.key"
        type="button"
        class="c-calendar__day"
        :class="{
          'c-calendar__day--outside': cell.isOutsideMonth,
          'c-calendar__day--today': cell.isToday,
          'c-calendar__day--selected': selectedDate === cell.key,
          'c-calendar__day--has-events': eventDateSet.has(cell.key),
        }"
        :data-date="cell.key"
        :aria-pressed="selectedDate === cell.key"
        :aria-current="cell.isToday ? 'date' : undefined"
        @click="selectDay(cell)"
      >
        <span class="c-calendar__day-number">{{ cell.day }}</span>
        <span v-if="eventDateSet.has(cell.key)" class="c-calendar__dot" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style lang="scss" src="./AppCalendar.scss"></style>
