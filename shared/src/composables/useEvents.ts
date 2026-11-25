import { computed, ref } from 'vue';
import { sharedCa } from '../locales/ca';
import type { EventFilter, EventItem, UpdateEventAttendancePayload } from '../types/events';
import { apiFetch } from '../utils/api';

const events = ref<EventItem[]>([]);
const isLoadingEvents = ref<boolean>(false);
const eventsError = ref<string | null>(null);

async function fetchEvents(filter: EventFilter = 'all'): Promise<EventItem[]> {
  isLoadingEvents.value = true;
  eventsError.value = null;

  try {
    const endpoint = filter === 'all' ? '/api/events' : `/api/events?filter=${encodeURIComponent(filter)}`;
    const response = await apiFetch<{ data: EventItem[] }>(endpoint);
    events.value = response.data;
    return response.data;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : sharedCa.feedback.eventsFetchError;
    eventsError.value = message;
    throw err;
  } finally {
    isLoadingEvents.value = false;
  }
}

async function updateAttendance(eventId: number, payload: UpdateEventAttendancePayload): Promise<EventItem> {
  eventsError.value = null;

  try {
    const response = await apiFetch<{ message: string; data: EventItem }>(`/api/events/${eventId}/attendance`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });

    events.value = events.value.map((item) => (item.id === eventId ? response.data : item));
    return response.data;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : sharedCa.feedback.eventAttendanceUpdateError;
    eventsError.value = message;
    throw err;
  }
}

export function useEvents() {
  return {
    events: computed(() => events.value),
    isLoading: computed(() => isLoadingEvents.value),
    error: computed(() => eventsError.value),
    fetchEvents,
    updateAttendance,
  };
}
