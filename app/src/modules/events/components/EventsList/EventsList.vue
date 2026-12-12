<script setup lang="ts">
import EventCard from '@/modules/events/components/EventCard/EventCard.vue';
import { AppButton, formatEventDateParts, type AttendanceStatus, type EventItem } from '@shared';
import { computed } from 'vue';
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
  (e: 'details-event', item: EventItem): void;
  (e: 'update-status', item: EventItem, status: AttendanceStatus): void;
  (e: 'retry'): void;
}>();

const { t, locale } = useI18n();

const formattedEvents = computed(() =>
  props.items.map((event) => ({
    raw: event,
    ...formatEventDateParts(event.start_date, locale.value),
  })),
);
</script>

<template>
  <section class="c-events-list" :aria-label="t('events.listAriaLabel')">
    <output v-if="isLoading && items.length === 0" class="c-events-list__status">
      {{ t('events.loading') }}
    </output>

    <div v-else-if="error && items.length === 0" class="c-events-list__status" role="alert">
      <p class="c-events-list__message">{{ error }}</p>
      <AppButton type="button" variant="outline-light" @click="emit('retry')">
        {{ t('events.retry') }}
      </AppButton>
    </div>

    <p v-else-if="items.length === 0" class="c-events-list__status">
      {{ t('events.empty') }}
    </p>

    <template v-else>
      <EventCard
        v-for="entry in formattedEvents"
        :key="entry.raw.id"
        :title="entry.raw.title"
        :day-number="entry.dayNumber"
        :month-name="entry.monthName"
        :location="entry.raw.location"
        :time="entry.time"
        :status="entry.raw.user_attendance_status"
        :confirmed="entry.raw.confirmed"
        :attendees-count="entry.raw.attendees_count"
        :carriers-count="entry.raw.carriers_count"
        :musicians-count="entry.raw.musicians_count"
        @click="emit('select-event', entry.raw)"
        @click-details="emit('details-event', entry.raw)"
        @update-status="(status) => emit('update-status', entry.raw, status)"
      />
    </template>
  </section>
</template>

<style lang="scss" src="./EventsList.scss"></style>
