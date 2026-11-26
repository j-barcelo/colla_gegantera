<script setup lang="ts">
import defaultAvatar from '../../../assets/images/default-avatar.svg';
import AppButton from '../AppButton/AppButton.vue';
import {
  pathCheck,
  pathContentCopy,
  pathLocationOnFilled,
  pathMyLocation,
  pathRemove,
  pathSchedule,
} from '../../icons';
import { sharedCa } from '../../locales/ca';
import type { EventAttendeeSummary, EventItem } from '../../types/events';
import { resolveStorageUrl } from '../../utils/api';
import { formatEventDateParts, formatEventFullDate } from '../../utils/date';
import { computed, ref } from 'vue';

interface Props {
  event: EventItem;
  locale?: string;
  showAttendance?: boolean;
  initialAttendeesLimit?: number;
}

const props = withDefaults(defineProps<Props>(), {
  locale: 'ca',
  showAttendance: false,
  initialAttendeesLimit: 6,
});

const emit = defineEmits<{
  'toggle-status': [event: EventItem];
  'copy-attendees': [summary: string];
}>();

const showAllAttendees = ref(false);

const resolvedImage = computed(() => resolveStorageUrl(props.event.image));

const locationParts = computed(() => {
  const rawLocation = props.event.location.trim();
  const rawAddress = props.event.address?.trim();

  if (rawAddress) {
    return { town: rawLocation, address: rawAddress };
  }

  const commaIndex = rawLocation.indexOf(',');
  if (commaIndex !== -1) {
    return {
      town: rawLocation.slice(0, commaIndex).trim(),
      address: rawLocation.slice(commaIndex + 1).trim(),
    };
  }

  return { town: rawLocation, address: '' };
});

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

const allAttendees = computed<EventAttendeeSummary[]>(() => props.event.attendees ?? []);

const visibleAttendees = computed(() =>
  showAllAttendees.value ? allAttendees.value : allAttendees.value.slice(0, props.initialAttendeesLimit),
);

const hasMoreAttendees = computed(() => allAttendees.value.length > props.initialAttendeesLimit);

const attendeeAvatar = (avatar: string | null): string => resolveStorageUrl(avatar) || defaultAvatar;

const copyAttendeesList = async (): Promise<void> => {
  const lines = allAttendees.value.map((attendee) => {
    const fullName = [attendee.name, attendee.surname].filter(Boolean).join(' ');
    const companions = attendee.companions_count > 0 ? ` +${attendee.companions_count}` : '';
    return `${fullName}${companions}`;
  });
  const text = lines.join('\n');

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
        :alt="sharedCa.events.posterAlt.replace('{title}', event.title)"
        class="c-event-detail__poster"
      />
    </div>

    <header class="c-event-detail__header">
      <h1 class="c-event-detail__title">{{ event.title }}</h1>

      <div class="c-event-detail__datetime">
        <span class="c-event-detail__date-label">
          <strong>{{ dateParts.dayNumber }}</strong> {{ formattedMonth }}
        </span>
        <span class="c-event-detail__time-label">
          <svg class="c-event-detail__time-icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
            <path :d="pathSchedule" />
          </svg>
          <span>{{ dateParts.time }}</span>
        </span>
      </div>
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
        <span>{{ sharedCa.events.viewMap }}</span>
      </AppButton>
    </section>

    <section v-if="event.description" class="c-event-detail__description-section">
      <p class="c-event-detail__description">{{ event.description }}</p>
    </section>

    <section v-if="event.itinerary.length > 0" class="c-event-detail__itinerary-section">
      <h2 class="c-event-detail__section-title">{{ sharedCa.events.itineraryTitle }}</h2>

      <ul class="c-event-detail__itinerary">
        <li v-for="(item, index) in event.itinerary" :key="`${item.time}-${index}`" class="c-event-detail__itinerary-item">
          <p class="c-event-detail__itinerary-heading">
            <strong>{{ item.time }}</strong> {{ item.title }}
          </p>
          <p v-if="item.location" class="c-event-detail__itinerary-place">{{ item.location }}</p>
        </li>
      </ul>
    </section>

    <section v-if="showAttendance" class="c-event-detail__attendance-section">
      <h2 class="c-event-detail__section-title c-event-detail__section-title--light">
        {{ sharedCa.events.attendanceTitle }}
      </h2>

      <div class="c-event-detail__status-row">
        <button
          type="button"
          class="c-attendance-toggle"
          :class="event.confirmed ? 'c-attendance-toggle--confirmed' : 'c-attendance-toggle--pending'"
          data-testid="detail-attendance-toggle"
          :aria-pressed="event.confirmed"
          :aria-label="event.confirmed ? sharedCa.events.confirmedAriaLabel : sharedCa.events.pendingAriaLabel"
          @click="emit('toggle-status', event)"
        >
          <svg class="c-attendance-toggle__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
            <path :d="event.confirmed ? pathCheck : pathRemove" />
          </svg>
        </button>

        <p class="c-event-detail__status-text">
          {{ event.confirmed ? sharedCa.events.confirmedMessage : sharedCa.events.pendingMessage }}
        </p>
      </div>

      <p v-if="formattedDeadline" class="c-event-detail__deadline">
        <strong>{{ sharedCa.events.deadlinePrefix }}</strong> {{ formattedDeadline }}
      </p>

      <div class="c-event-detail__counts">
        <p class="c-event-detail__count-line">
          {{ sharedCa.events.attendeesCount }}
          <strong>{{ event.attendees_count }}</strong>
          {{ sharedCa.events.peopleLabel }}
        </p>
        <p class="c-event-detail__roles-line">
          <span>
            <strong>{{ event.musicians_count }}</strong> {{ sharedCa.events.musiciansLabel }}
          </span>
          <span>
            <strong>{{ event.carriers_count }}</strong> {{ sharedCa.events.carriersLabel }}
          </span>
        </p>
      </div>

      <div v-if="allAttendees.length > 0" class="c-event-detail__attendees-block">
        <button
          type="button"
          class="c-event-detail__copy-btn"
          data-testid="copy-attendees-btn"
          :aria-label="sharedCa.events.copyAttendeesAriaLabel"
          @click="copyAttendeesList"
        >
          <svg class="c-event-detail__icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
            <path :d="pathContentCopy" />
          </svg>
        </button>

        <ul class="c-event-detail__attendees">
          <li v-for="attendee in visibleAttendees" :key="attendee.id" class="c-event-detail__attendee">
            <img
              :src="attendeeAvatar(attendee.avatar)"
              :alt="attendee.name || sharedCa.events.defaultAvatarAlt"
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
          @click="showAllAttendees = !showAllAttendees"
        >
          {{ showAllAttendees ? sharedCa.events.showLessList : sharedCa.events.fullList }}
        </button>
      </div>
    </section>
  </article>
</template>

<style lang="scss" src="./EventDetailView.scss"></style>
