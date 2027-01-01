<script setup lang="ts">
import { t } from '../../../i18n/instance';
import { computed, ref } from 'vue';
import defaultAvatar from '../../../../../assets/images/default-avatar.svg';
import { pathContentCopy, pathLocationOnFilled, pathMyLocation, pathSchedule } from '../../../../core/icons';
import { resolveStorageUrl } from '../../../../core/utils/api';
import { formatEventDateParts, formatEventFullDate } from '../../../../core/utils/date';
import AppButton from '../../../../ui/AppButton/AppButton.vue';
import type { AttendanceStatus, EventAttendeeSummary, EventItem } from '../../types/events';
import { formatAttendeesClipboardText, splitEventLocation } from '../../utils/events';
import AttendanceToggle from '../AttendanceToggle/AttendanceToggle.vue';

interface Props {
  event: EventItem;
  locale?: string;
  showAttendance?: boolean;
  initialAttendeesLimit?: number;
  headingTag?: 'h1' | 'h2';
}

const props = withDefaults(defineProps<Props>(), {
  locale: 'ca',
  showAttendance: false,
  initialAttendeesLimit: 6,
  headingTag: 'h1',
});

const emit = defineEmits<{
  'update-status': [event: EventItem, status: AttendanceStatus];
  'copy-attendees': [summary: string];
}>();

const showAllAttendees = ref(false);
const isChoosingAttendance = ref(false);

const attendanceStatus = computed<AttendanceStatus>(
  () => props.event.user_attendance_status ?? (props.event.confirmed ? 'confirmed' : 'pending'),
);

const statusMessage = computed(() => {
  if (attendanceStatus.value === 'confirmed') return t('events.confirmedMessage');
  if (attendanceStatus.value === 'declined') return t('events.declinedMessage');
  return t('events.pendingMessage');
});

const companionsMessage = computed(() => {
  if (attendanceStatus.value !== 'confirmed') return '';

  const count = props.event.user_attendance?.companions_count ?? 0;
  if (count <= 0) return '';

  return count === 1
    ? t('events.companionSingleMessage')
    : t('events.companionsMessage', { count });
});

const resolvedImage = computed(() => resolveStorageUrl(props.event.image));

const locationParts = computed(() => splitEventLocation(props.event.location, props.event.address));

const safeMapUrl = computed(() => {
  if (props.event.map_url) {
    return /^https?:\/\//i.test(props.event.map_url) ? props.event.map_url : null;
  }

  const query = [locationParts.value.address, locationParts.value.town].filter(Boolean).join(', ');
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null;
});

const dateParts = computed(() => formatEventDateParts(props.event.start_date, props.locale));

const formattedMonth = computed(() => {
  const lower = dateParts.value.monthName.toLowerCase();
  return lower ? lower.charAt(0).toUpperCase() + lower.slice(1) : '';
});

const formattedDeadline = computed(() =>
  props.event.attendance_deadline ? formatEventFullDate(props.event.attendance_deadline, props.locale) : '',
);

const isPastEvent = computed(() => {
  const refIso = props.event.end_date ?? props.event.start_date;
  const refTime = new Date(refIso).getTime();
  return !Number.isNaN(refTime) && refTime < Date.now();
});

const isAttendanceLocked = computed(() => {
  if (isPastEvent.value) return true;
  if (!props.event.attendance_deadline) return false;
  const deadlineTime = new Date(props.event.attendance_deadline).getTime();
  return !Number.isNaN(deadlineTime) && deadlineTime < Date.now();
});

const allAttendees = computed<EventAttendeeSummary[]>(() => props.event.attendees ?? []);

const hasMoreAttendees = computed(() => allAttendees.value.length > props.initialAttendeesLimit);

const isAttendeesExpanded = computed(() => showAllAttendees.value && hasMoreAttendees.value);

const visibleAttendees = computed(() =>
  isAttendeesExpanded.value ? allAttendees.value : allAttendees.value.slice(0, props.initialAttendeesLimit),
);

const attendeeAvatar = (avatar: string | null): string => resolveStorageUrl(avatar) || defaultAvatar;

const copyAttendeesList = async (): Promise<void> => {
  const text = formatAttendeesClipboardText(allAttendees.value);

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
  }

  emit('copy-attendees', text);
};
</script>

<template>
  <article class="c-event-detail">
    <div v-if="resolvedImage" class="c-event-detail__hero">
      <img
        :src="resolvedImage"
        :alt="t('events.posterAlt', { title: event.title })"
        class="c-event-detail__poster"
      />
      <img :src="resolvedImage" alt="" aria-hidden="true" class="c-event-detail__backdrop" />
    </div>

    <header class="c-event-detail__header">
      <component :is="headingTag" class="c-event-detail__title">{{ event.title }}</component>

      <time :datetime="event.start_date" class="c-event-detail__datetime">
        <span class="c-event-detail__date-label">
          <strong>{{ dateParts.dayNumber }}</strong> {{ formattedMonth }}
        </span>
        <span class="c-event-detail__time-label">
          <svg class="c-event-detail__time-icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
            <path :d="pathSchedule" />
          </svg>
          <span>{{ dateParts.time }}</span>
        </span>
      </time>
    </header>

    <section class="c-event-detail__location-section">
      <div class="c-event-detail__location-row">
        <svg class="c-event-detail__location-icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
          <path :d="pathLocationOnFilled" />
        </svg>
        <span class="c-event-detail__location-text">
          <strong>{{ locationParts.town }}</strong
          ><template v-if="locationParts.address">, {{ locationParts.address }}</template>
        </span>
      </div>

      <AppButton
        v-if="safeMapUrl"
        :href="safeMapUrl"
        target="_blank"
        rel="noopener noreferrer"
        variant="outline-dark"
        class="c-event-detail__map-btn"
        data-testid="event-map-link"
      >
        <svg class="c-event-detail__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
          <path :d="pathMyLocation" />
        </svg>
        <span>{{ t('events.viewMap') }}</span>
      </AppButton>
    </section>

    <section v-if="event.description" class="c-event-detail__description-section">
      <p class="c-event-detail__description">{{ event.description }}</p>
    </section>

    <section v-if="event.itinerary.length > 0" class="c-event-detail__itinerary-section">
      <h2 class="c-event-detail__section-title">{{ t('events.itineraryTitle') }}</h2>

      <ol class="c-event-detail__itinerary">
        <li
          v-for="(item, index) in event.itinerary"
          :key="`${item.time}-${index}`"
          class="c-event-detail__itinerary-item"
        >
          <p class="c-event-detail__itinerary-heading">
            <time><strong>{{ item.time }}</strong></time> {{ item.title }}
          </p>
          <p v-if="item.location" class="c-event-detail__itinerary-place">{{ item.location }}</p>
        </li>
      </ol>
    </section>

    <section v-if="showAttendance" class="c-event-detail__attendance-section">
      <h2 class="c-event-detail__section-title c-event-detail__section-title--light">
        {{ t('events.attendanceTitle') }}
      </h2>

      <div class="c-event-detail__status-row">
        <AttendanceToggle
          v-model:choosing="isChoosingAttendance"
          :status="attendanceStatus"
          :disabled="isAttendanceLocked"
          toggle-test-id="detail-attendance-toggle"
          @select-status="emit('update-status', event, $event)"
        />

        <p v-if="!isChoosingAttendance" class="c-event-detail__status-text">
          {{ statusMessage }}
          <template v-if="companionsMessage">
            <br />
            {{ companionsMessage }}
          </template>
        </p>
      </div>

      <p v-if="isPastEvent" class="c-event-detail__deadline" data-testid="past-event-attendance-notice">
        {{ t('events.pastEventAttendanceLocked') }}
      </p>

      <p v-else-if="formattedDeadline" class="c-event-detail__deadline">
        <strong>{{ t('events.deadlinePrefix') }}</strong> {{ formattedDeadline }}
      </p>

      <div class="c-event-detail__counts">
        <p class="c-event-detail__count-line">
          {{ t('events.attendeesCount') }}
          <strong>{{ event.attendees_count }}</strong>
          {{ t('events.peopleLabel') }}
        </p>
        <p class="c-event-detail__roles-line">
          <span>
            <strong>{{ event.musicians_count }}</strong> {{ t('events.musiciansLabel') }}
          </span>
          <span>
            <strong>{{ event.carriers_count }}</strong> {{ t('events.carriersLabel') }}
          </span>
        </p>
      </div>

      <div v-if="allAttendees.length > 0" class="c-event-detail__attendees-block">
        <button
          type="button"
          class="c-event-detail__copy-btn"
          data-testid="copy-attendees-btn"
          :aria-label="t('events.copyAttendeesAriaLabel')"
          @click="copyAttendeesList"
        >
          <svg class="c-event-detail__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
            <path :d="pathContentCopy" />
          </svg>
        </button>

        <ul class="c-event-detail__attendees" :class="{ 'c-event-detail__attendees--expanded': isAttendeesExpanded }">
          <li v-for="attendee in visibleAttendees" :key="attendee.id" class="c-event-detail__attendee">
            <img
              :src="attendeeAvatar(attendee.avatar)"
              :alt="attendee.name || t('events.defaultAvatarAlt')"
              class="c-event-detail__avatar"
            />
            <span class="c-event-detail__attendee-name">
              <strong>{{ attendee.name }}</strong
              >{{ attendee.surname ? ` ${attendee.surname}` : ''
              }}<strong v-if="attendee.companions_count > 0">{{ ` +${attendee.companions_count}` }}</strong>
            </span>
          </li>
        </ul>

        <button
          v-if="hasMoreAttendees"
          type="button"
          class="c-event-detail__full-list-btn"
          data-testid="toggle-full-attendees-btn"
          :aria-expanded="isAttendeesExpanded"
          @click="showAllAttendees = !showAllAttendees"
        >
          {{ isAttendeesExpanded ? t('events.showLessList') : t('events.fullList') }}
        </button>
      </div>
    </section>
  </article>
</template>

<style lang="scss" src="./EventDetailView.scss"></style>
