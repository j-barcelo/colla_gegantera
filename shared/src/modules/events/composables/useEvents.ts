import { computed, ref } from 'vue';
import { sharedCa } from '../../../locales/ca';
import type {
  AttendanceStatus,
  CreateEventPayload,
  EventFilter,
  EventItem,
  EventType,
  UpdateEventAttendancePayload,
  UpdateEventPayload,
} from '../types/events';
import { apiFetch } from '../../../core/utils/api';

const events = ref<EventItem[]>([]);
const isLoadingEvents = ref<boolean>(false);
const eventsError = ref<string | null>(null);
let activeQueryFilter: EventFilter = 'all';
let activeQueryType: EventType | undefined;

export function applyOptimisticAttendance(item: EventItem, status: AttendanceStatus): EventItem {
  return {
    ...item,
    confirmed: status === 'confirmed',
    user_attendance_status: status,
    user_attendance: item.user_attendance ? { ...item.user_attendance, status } : null,
  };
}

async function fetchEvents(filter: EventFilter = 'all', type?: EventType): Promise<EventItem[]> {
  isLoadingEvents.value = true;
  eventsError.value = null;
  activeQueryFilter = filter;
  activeQueryType = type;

  try {
    const params = new URLSearchParams();

    if (filter !== 'all') params.set('filter', filter);

    if (type) params.set('type', type);

    const query = params.toString();
    const endpoint = query ? `/api/events?${query}` : '/api/events';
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

async function fetchEvent(eventId: number): Promise<EventItem> {
  const response = await apiFetch<{ data: EventItem }>(`/api/events/${eventId}`);
  const exists = events.value.some((item) => item.id === eventId);

  if (exists) events.value = events.value.map((item) => (item.id === eventId ? response.data : item));

  return response.data;
}

async function updateAttendance(eventId: number, payload: UpdateEventAttendancePayload): Promise<EventItem> {
  eventsError.value = null;
  const previousEvent = events.value.find((item) => item.id === eventId);

  if (previousEvent) {
    events.value = events.value.map((item) =>
      item.id === eventId ? applyOptimisticAttendance(item, payload.status) : item,
    );
  }

  try {
    const response = await apiFetch<{ message: string; data: EventItem }>(`/api/events/${eventId}/attendance`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });

    events.value = events.value.map((item) => (item.id === eventId ? response.data : item));
    return response.data;
  } catch (err: unknown) {
    if (previousEvent) {
      events.value = events.value.map((item) => (item.id === eventId ? previousEvent : item));
    }

    const message = err instanceof Error ? err.message : sharedCa.feedback.eventAttendanceUpdateError;
    eventsError.value = message;
    throw err;
  }
}

function sortEventsChronologically(list: EventItem[]): EventItem[] {
  return [...list].sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime());
}

function matchesActiveFilters(item: EventItem): boolean {
  if (activeQueryType && item.type !== activeQueryType) return false;
  if (activeQueryFilter === 'confirmed' && !item.confirmed) return false;
  if (activeQueryFilter === 'pending' && item.user_attendance_status !== 'pending') return false;

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const eventTime = new Date(item.start_date).getTime();
  if (!Number.isNaN(eventTime) && eventTime < startOfToday.getTime()) return false;

  return true;
}

function buildEventBody(payload: CreateEventPayload | UpdateEventPayload, methodOverride?: 'PUT'): FormData | string {
  if (!payload.image) return JSON.stringify(payload);

  const formData = new FormData();
  if (methodOverride) formData.append('_method', methodOverride);
  formData.append('type', payload.type);
  formData.append('title', payload.title);
  formData.append('start_date', payload.start_date);
  formData.append('location', payload.location);

  if (payload.end_date) formData.append('end_date', payload.end_date);
  if (payload.attendance_deadline) formData.append('attendance_deadline', payload.attendance_deadline);
  if (payload.address) formData.append('address', payload.address);
  if (payload.description) formData.append('description', payload.description);
  if (payload.map_url) formData.append('map_url', payload.map_url);
  if (payload.itinerary && payload.itinerary.length > 0) {
    formData.append('itinerary', JSON.stringify(payload.itinerary));
  }
  formData.append('image', payload.image);

  return formData;
}

async function createEvent(payload: CreateEventPayload): Promise<EventItem> {
  eventsError.value = null;

  try {
    const response = await apiFetch<{ message: string; data: EventItem }>('/api/admin/events', {
      method: 'POST',
      body: buildEventBody(payload),
    });

    if (matchesActiveFilters(response.data)) {
      events.value = sortEventsChronologically([...events.value, response.data]);
    }

    return response.data;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : sharedCa.feedback.eventCreateError;
    eventsError.value = message;
    throw err;
  }
}

async function updateEvent(eventId: number, payload: UpdateEventPayload): Promise<EventItem> {
  eventsError.value = null;

  try {
    const hasFile = Boolean(payload.image);
    const response = await apiFetch<{ message: string; data: EventItem }>(`/api/admin/events/${eventId}`, {
      method: hasFile ? 'POST' : 'PUT',
      body: buildEventBody(payload, hasFile ? 'PUT' : undefined),
    });

    if (matchesActiveFilters(response.data)) {
      const exists = events.value.some((item) => item.id === eventId);
      const nextList = exists
        ? events.value.map((item) => (item.id === eventId ? response.data : item))
        : [...events.value, response.data];
      events.value = sortEventsChronologically(nextList);
    } else {
      events.value = events.value.filter((item) => item.id !== eventId);
    }

    return response.data;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : sharedCa.feedback.eventUpdateError;
    eventsError.value = message;
    throw err;
  }
}

async function deleteEvent(eventId: number): Promise<void> {
  eventsError.value = null;

  try {
    await apiFetch<{ message: string }>(`/api/admin/events/${eventId}`, { method: 'DELETE' });

    events.value = events.value.filter((item) => item.id !== eventId);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : sharedCa.feedback.eventDeleteError;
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
    fetchEvent,
    createEvent,
    updateEvent,
    deleteEvent,
    updateAttendance,
  };
}
