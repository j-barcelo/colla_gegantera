import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sharedCa } from '../../../../../src/locales/ca';
import type { EventItem } from '../../../../../src/modules/events/types/events';
import * as apiModule from '../../../../../src/core/utils/api';
import { applyOptimisticAttendance, useEvents } from '../../../../../src/modules/events/composables/useEvents';

vi.mock('../../../../../src/core/utils/api', async () => {
  const actual = await vi.importActual<typeof import('../../../../../src/core/utils/api')>(
    '../../../../../src/core/utils/api',
  );
  return { ...actual, apiFetch: vi.fn() };
});

const buildMockEvent = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 1,
  title: "23ª Trobada de Gegants d'Inca",
  description: 'Plantada i cercavila.',
  image: null,
  itinerary: [],
  type: 'trobada',
  start_date: '2027-01-10T09:30:00Z',
  end_date: '2027-01-10T14:00:00Z',
  attendance_deadline: '2027-01-07T23:59:00Z',
  location: 'Inca',
  map_url: null,
  is_public: true,
  confirmed: false,
  user_attendance_status: 'pending',
  user_attendance: null,
  attendees_count: 10,
  carriers_count: 6,
  musicians_count: 4,
  created_at: null,
  updated_at: null,
  ...overrides,
});

describe('useEvents composable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('applies optimistic attendance preserving user_attendance details and setting confirmed accurately', () => {
    const withAttendance = buildMockEvent({
      confirmed: true,
      user_attendance_status: 'confirmed',
      user_attendance: {
        status: 'confirmed',
        companions_count: 2,
        performance_role: 'Portadors',
        lunch_attending: true,
        notes: 'Arribam dora',
      },
    });

    const declined = applyOptimisticAttendance(withAttendance, 'declined');
    expect(declined.confirmed).toBe(false);
    expect(declined.user_attendance_status).toBe('declined');
    expect(declined.user_attendance).toEqual({
      status: 'declined',
      companions_count: 2,
      performance_role: 'Portadors',
      lunch_attending: true,
      notes: 'Arribam dora',
    });

    const withoutAttendance = applyOptimisticAttendance(buildMockEvent({ user_attendance: null }), 'confirmed');
    expect(withoutAttendance.confirmed).toBe(true);
    expect(withoutAttendance.user_attendance).toBeNull();
  });

  it('fetches upcoming events via GET /api/events, toggles isLoading, and updates state', async () => {
    const mockEvents = [buildMockEvent({ id: 1 }), buildMockEvent({ id: 2, title: 'Assaig general' })];
    let resolveFetch!: (value: { data: EventItem[] }) => void;
    vi.mocked(apiModule.apiFetch).mockImplementationOnce(
      () =>
        new Promise<{ data: EventItem[] }>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const { fetchEvents, events, isLoading, error } = useEvents();
    const pending = fetchEvents();

    expect(isLoading.value).toBe(true);

    resolveFetch({ data: mockEvents });
    const result = await pending;

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/events');
    expect(result).toEqual(mockEvents);
    expect(events.value).toEqual(mockEvents);
    expect(isLoading.value).toBe(false);
    expect(error.value).toBeNull();
  });

  it('passes filter query parameter when filter is not all', async () => {
    const confirmedEvent = buildMockEvent({ id: 5, confirmed: true, user_attendance_status: 'confirmed' });
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [confirmedEvent] });

    const { fetchEvents, events } = useEvents();
    await fetchEvents('confirmed');

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/events?filter=confirmed');
    expect(events.value).toEqual([confirmedEvent]);
  });

  it('passes type query parameter when event type filter is provided', async () => {
    const rehearsalEvent = buildMockEvent({ id: 9, type: 'assaig', title: 'Assaig general' });
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [rehearsalEvent] });

    const { fetchEvents, events } = useEvents();
    await fetchEvents('all', 'assaig');

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/events?type=assaig');
    expect(events.value).toEqual([rehearsalEvent]);
  });

  it('fetches calendar events by year, caches loaded years, and syncs created past events', async () => {
    const novEvent = buildMockEvent({ id: 20, title: 'Trobada novembre', start_date: '2024-11-10T10:00:00Z' });
    const createdPast = buildMockEvent({ id: 21, title: 'Assaig novembre', start_date: '2024-11-20T18:00:00Z' });

    const { fetchCalendarYear, resetCalendarCache, createEvent, calendarEvents } = useEvents();
    resetCalendarCache();

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [novEvent] });
    await fetchCalendarYear(2024);

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/events?from=2024-01-01&to=2024-12-31');
    expect(calendarEvents.value).toEqual([novEvent]);

    // Requesting the same year again uses cache without another API call
    await fetchCalendarYear(2024);
    expect(apiModule.apiFetch).toHaveBeenCalledTimes(1);

    // Requesting a different year fetches that year and merges it
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [] });
    await fetchCalendarYear(2025);
    expect(apiModule.apiFetch).toHaveBeenLastCalledWith('/api/events?from=2025-01-01&to=2025-12-31');

    // Creating a past event within a loaded year adds it to calendarEvents without polluting upcoming list
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Creat', data: createdPast });
    await createEvent({
      type: 'trobada',
      title: 'Assaig novembre',
      start_date: '2024-11-20T18:00:00Z',
      location: 'Inca',
    });

    expect(calendarEvents.value.map((e) => e.id)).toEqual([20, 21]);
  });

  it('fetches single event detail via GET /api/events/:id and updates only the matching item', async () => {
    const first = buildMockEvent({ id: 1, title: 'Primer' });
    const second = buildMockEvent({ id: 2, title: 'Segon' });
    const detailed = buildMockEvent({
      id: 1,
      title: 'Primer',
      attendees: [
        { id: 2, name: 'Miquel', surname: 'Pons', avatar: null, companions_count: 0, performance_role: 'Portadors' },
      ],
    });
    const unlisted = buildMockEvent({ id: 99, title: 'Fora de llista' });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [first, second] });
    const { fetchEvents, fetchEvent, events } = useEvents();
    await fetchEvents();

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: detailed });
    const result = await fetchEvent(1);

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/events/1');
    expect(result).toEqual(detailed);
    expect(events.value[0].attendees).toHaveLength(1);
    expect(events.value[1]).toEqual(second);

    const listRefBeforeUnlisted = events.value;
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: unlisted });
    const unlistedResult = await fetchEvent(99);

    expect(unlistedResult).toEqual(unlisted);
    expect(events.value).toBe(listRefBeforeUnlisted);
  });

  it('sets error state when fetchEvents fails', async () => {
    const errorMessage = sharedCa.feedback.eventsFetchError;
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error(errorMessage));

    const { fetchEvents, error, isLoading } = useEvents();

    await expect(fetchEvents()).rejects.toThrow(errorMessage);
    expect(error.value).toBe(errorMessage);
    expect(isLoading.value).toBe(false);
  });

  it('updates attendance via PUT /api/events/:id/attendance and refreshes only the matching event', async () => {
    const other = buildMockEvent({ id: 1, confirmed: false, user_attendance_status: 'pending' });
    const target = buildMockEvent({ id: 2, confirmed: false, attendees_count: 10, carriers_count: 6 });
    const updatedTarget = buildMockEvent({
      id: 2,
      confirmed: true,
      user_attendance_status: 'confirmed',
      attendees_count: 11,
      carriers_count: 7,
    });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [other, target] });
    const { fetchEvents, updateAttendance, events } = useEvents();
    await fetchEvents();

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: '', data: updatedTarget });

    const pendingRequest = updateAttendance(2, { status: 'confirmed' });

    expect(events.value[0]).toEqual(other);
    expect(events.value[1].confirmed).toBe(true);
    expect(events.value[1].user_attendance_status).toBe('confirmed');

    const result = await pendingRequest;

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/events/2/attendance', {
      method: 'PUT',
      body: JSON.stringify({ status: 'confirmed' }),
    });
    expect(result).toEqual(updatedTarget);
    expect(events.value[0]).toEqual(other);
    expect(events.value[1]).toEqual(updatedTarget);
  });

  it('rolls back optimistic attendance update only for the matching event on failure', async () => {
    const other = buildMockEvent({ id: 1, confirmed: true, user_attendance_status: 'confirmed' });
    const target = buildMockEvent({ id: 2, confirmed: true, user_attendance_status: 'confirmed' });
    const errorMessage = sharedCa.feedback.eventAttendanceUpdateError;

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [other, target] });
    const { fetchEvents, updateAttendance, events, error } = useEvents();
    await fetchEvents();

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error(errorMessage));

    const pendingRequest = updateAttendance(2, { status: 'declined' });
    expect(events.value[0]).toEqual(other);
    expect(events.value[1].confirmed).toBe(false);
    expect(events.value[1].user_attendance_status).toBe('declined');

    await expect(pendingRequest).rejects.toThrow(errorMessage);
    expect(events.value[0]).toEqual(other);
    expect(events.value[1]).toEqual(target);
    expect(error.value).toBe(errorMessage);
  });

  it('does not touch events list when updating attendance for an unlisted event', async () => {
    const existing = buildMockEvent({ id: 1 });
    const unlistedUpdated = buildMockEvent({ id: 99, confirmed: true, user_attendance_status: 'confirmed' });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [existing] });
    const { fetchEvents, updateAttendance, events } = useEvents();
    await fetchEvents();

    const listRefBefore = events.value;
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: '', data: unlistedUpdated });
    const pendingOk = updateAttendance(99, { status: 'confirmed' });
    expect(events.value).toBe(listRefBefore);
    expect(await pendingOk).toEqual(unlistedUpdated);

    const listRefBeforeFail = events.value;
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('Fail'));
    await expect(updateAttendance(99, { status: 'declined' })).rejects.toThrow('Fail');
    expect(events.value).toBe(listRefBeforeFail);
  });

  it('creates an event via POST /api/admin/events and inserts it chronologically', async () => {
    const later = buildMockEvent({ id: 1, start_date: '2027-02-10T10:00:00Z' });
    const created = buildMockEvent({ id: 2, type: 'assaig', title: 'Assaig nou', start_date: '2027-01-20T18:00:00Z' });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [later] });
    const { fetchEvents, createEvent, events } = useEvents();
    await fetchEvents();

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Creat', data: created });
    const result = await createEvent({
      type: 'assaig',
      title: 'Assaig nou',
      start_date: '2027-01-20T18:00:00Z',
      location: 'Inca',
    });

    expect(apiModule.apiFetch).toHaveBeenLastCalledWith('/api/admin/events', {
      method: 'POST',
      body: JSON.stringify({
        type: 'assaig',
        title: 'Assaig nou',
        start_date: '2027-01-20T18:00:00Z',
        location: 'Inca',
      }),
    });
    expect(result).toEqual(created);
    expect(events.value.map((e) => e.id)).toEqual([2, 1]);
  });

  it('sends FormData with all populated optional fields when creating an event with an image', async () => {
    const poster = new File(['img'], 'cartell.webp', { type: 'image/webp' });
    const itinerary = [{ time: '09:30h', title: 'Plantada', location: 'Plaça' }];
    const created = buildMockEvent({ id: 3, type: 'trobada', image: '/storage/events/cartell.webp' });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Creat', data: created });
    const { createEvent } = useEvents();
    await createEvent({
      type: 'trobada',
      title: 'Trobada amb cartell',
      start_date: '2027-03-01T09:30:00Z',
      end_date: '2027-03-01T14:00:00Z',
      attendance_deadline: '2027-02-25T23:59:00Z',
      location: 'Inca',
      address: 'Plaça Espanya, 1',
      description: 'Cercavila i dinar',
      map_url: 'https://maps.example/inca',
      itinerary,
      image: poster,
    });

    const [, init] = vi.mocked(apiModule.apiFetch).mock.calls[0];
    expect(init?.method).toBe('POST');
    const body = init?.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.has('_method')).toBe(false);
    expect(body.get('type')).toBe('trobada');
    expect(body.get('title')).toBe('Trobada amb cartell');
    expect(body.get('start_date')).toBe('2027-03-01T09:30:00Z');
    expect(body.get('location')).toBe('Inca');
    expect(body.get('end_date')).toBe('2027-03-01T14:00:00Z');
    expect(body.get('attendance_deadline')).toBe('2027-02-25T23:59:00Z');
    expect(body.get('address')).toBe('Plaça Espanya, 1');
    expect(body.get('description')).toBe('Cercavila i dinar');
    expect(body.get('map_url')).toBe('https://maps.example/inca');
    expect(body.get('itinerary')).toBe(JSON.stringify(itinerary));
    expect(body.get('image')).toBe(poster);
  });

  it('omits empty optional fields and empty itinerary from FormData when creating with an image', async () => {
    const poster = new File(['img'], 'minimal.webp', { type: 'image/webp' });
    const created = buildMockEvent({ id: 4, type: 'assaig', image: '/storage/events/minimal.webp' });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Creat', data: created });
    const { createEvent } = useEvents();
    await createEvent({
      type: 'assaig',
      title: 'Assaig mínim',
      start_date: '2027-03-05T19:00:00Z',
      location: 'Local',
      itinerary: [],
      image: poster,
    });

    const [, init] = vi.mocked(apiModule.apiFetch).mock.calls[0];
    const body = init?.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.has('_method')).toBe(false);
    expect(body.has('end_date')).toBe(false);
    expect(body.has('attendance_deadline')).toBe(false);
    expect(body.has('address')).toBe(false);
    expect(body.has('description')).toBe(false);
    expect(body.has('map_url')).toBe(false);
    expect(body.has('itinerary')).toBe(false);
    expect(body.get('image')).toBe(poster);
  });

  it('updates an event via PUT or POST _method=PUT, appends unlisted matching events, and resorts list', async () => {
    const initial = buildMockEvent({ id: 1, title: 'Original', start_date: '2027-01-10T10:00:00Z' });
    const other = buildMockEvent({ id: 2, title: 'Segon', start_date: '2027-02-10T10:00:00Z' });
    const updated = buildMockEvent({ id: 1, title: 'Actualitzat', start_date: '2027-03-10T10:00:00Z' });
    const newlyMatched = buildMockEvent({ id: 3, title: 'Nou coincident', start_date: '2027-02-20T10:00:00Z' });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [initial, other] });
    const { fetchEvents, updateEvent, events } = useEvents();
    await fetchEvents();

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Actualitzat', data: updated });
    const result = await updateEvent(1, {
      type: 'trobada',
      title: 'Actualitzat',
      start_date: '2027-03-10T10:00:00Z',
      location: 'Inca',
      remove_image: true,
    });

    expect(apiModule.apiFetch).toHaveBeenLastCalledWith('/api/admin/events/1', {
      method: 'PUT',
      body: JSON.stringify({
        type: 'trobada',
        title: 'Actualitzat',
        start_date: '2027-03-10T10:00:00Z',
        location: 'Inca',
        remove_image: true,
      }),
    });
    expect(result).toEqual(updated);
    expect(events.value.map((e) => e.id)).toEqual([2, 1]);

    const poster = new File(['img'], 'new.webp', { type: 'image/webp' });
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Actualitzat', data: updated });
    await updateEvent(1, {
      type: 'trobada',
      title: 'Actualitzat',
      start_date: '2027-03-10T10:00:00Z',
      location: 'Inca',
      image: poster,
    });

    const lastCall = vi.mocked(apiModule.apiFetch).mock.calls.at(-1);
    expect(lastCall?.[0]).toBe('/api/admin/events/1');
    expect(lastCall?.[1]?.method).toBe('POST');
    const formData = lastCall?.[1]?.body as FormData;
    expect(formData).toBeInstanceOf(FormData);
    expect(formData.get('_method')).toBe('PUT');
    expect(formData.get('image')).toBe(poster);

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Actualitzat', data: newlyMatched });
    await updateEvent(3, {
      type: 'trobada',
      title: 'Nou coincident',
      start_date: '2027-02-20T10:00:00Z',
      location: 'Inca',
    });
    expect(events.value.map((e) => e.id)).toEqual([2, 3, 1]);
  });

  it('deletes an event via DELETE /api/admin/events/{id} and removes it from state', async () => {
    const first = buildMockEvent({ id: 1 });
    const second = buildMockEvent({ id: 2 });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [first, second] });
    const { fetchEvents, deleteEvent, events } = useEvents();
    await fetchEvents();

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Eliminat' });
    await deleteEvent(1);

    expect(apiModule.apiFetch).toHaveBeenLastCalledWith('/api/admin/events/1', { method: 'DELETE' });
    expect(events.value.map((e) => e.id)).toEqual([2]);
  });

  it('sets error state and rethrows when createEvent, updateEvent, or deleteEvent fail', async () => {
    const { createEvent, updateEvent, deleteEvent, error } = useEvents();
    const payload = {
      type: 'assaig' as const,
      title: 'Assaig',
      start_date: '2027-02-10T18:00:00Z',
      location: 'Inca',
    };

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('Create boom'));
    await expect(createEvent(payload)).rejects.toThrow('Create boom');
    expect(error.value).toBe('Create boom');

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('raw-create-error');
    await expect(createEvent(payload)).rejects.toBe('raw-create-error');
    expect(error.value).toBe(sharedCa.feedback.eventCreateError);

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('Update boom'));
    await expect(updateEvent(1, payload)).rejects.toThrow('Update boom');
    expect(error.value).toBe('Update boom');

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('raw-update-error');
    await expect(updateEvent(1, payload)).rejects.toBe('raw-update-error');
    expect(error.value).toBe(sharedCa.feedback.eventUpdateError);

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error('Delete boom'));
    await expect(deleteEvent(1)).rejects.toThrow('Delete boom');
    expect(error.value).toBe('Delete boom');

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce('raw-delete-error');
    await expect(deleteEvent(1)).rejects.toBe('raw-delete-error');
    expect(error.value).toBe(sharedCa.feedback.eventDeleteError);
  });

  it('filters created and updated events by active type, confirmed, pending, and start-of-today boundary', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 4, 15, 14, 30, 0, 0));

    const startOfTodayIso = new Date(2027, 4, 15, 0, 0, 0, 0).toISOString();
    const existingAssaig = buildMockEvent({ id: 1, type: 'assaig', start_date: '2027-06-10T18:00:00Z' });
    const otherAssaig = buildMockEvent({ id: 5, type: 'assaig', start_date: '2027-06-15T18:00:00Z' });
    const createdMatchingAssaig = buildMockEvent({ id: 2, type: 'assaig', start_date: startOfTodayIso });
    const createdTrobada = buildMockEvent({ id: 3, type: 'trobada', start_date: '2027-06-12T10:00:00Z' });
    const movedToPast = buildMockEvent({ id: 1, type: 'assaig', start_date: '2020-01-01T18:00:00Z' });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [existingAssaig, otherAssaig] });
    const { fetchEvents, createEvent, updateEvent, events } = useEvents();
    await fetchEvents('all', 'assaig');

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Creat', data: createdMatchingAssaig });
    await createEvent({
      type: 'assaig',
      title: 'Assaig avui a mitjanit',
      start_date: startOfTodayIso,
      location: 'Inca',
    });
    expect(events.value.map((e) => e.id)).toEqual([2, 1, 5]);

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Creat', data: createdTrobada });
    await createEvent({
      type: 'trobada',
      title: 'Trobada fora de filtre',
      start_date: '2027-06-12T10:00:00Z',
      location: 'Inca',
    });
    expect(events.value.map((e) => e.id)).toEqual([2, 1, 5]);

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Actualitzat', data: movedToPast });
    await updateEvent(1, {
      type: 'assaig',
      title: 'Assaig passat',
      start_date: '2020-01-01T18:00:00Z',
      location: 'Inca',
    });
    expect(events.value.map((e) => e.id)).toEqual([2, 5]);

    // Active filter: confirmed
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [] });
    await fetchEvents('confirmed');

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      message: 'Creat',
      data: buildMockEvent({
        id: 10,
        confirmed: false,
        user_attendance_status: 'pending',
        start_date: '2027-07-01T10:00:00Z',
      }),
    });
    await createEvent({ type: 'trobada', title: 'No confirmat', start_date: '2027-07-01T10:00:00Z', location: 'Inca' });
    expect(events.value).toEqual([]);

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      message: 'Creat',
      data: buildMockEvent({
        id: 11,
        confirmed: true,
        user_attendance_status: 'confirmed',
        start_date: '2027-07-01T10:00:00Z',
      }),
    });
    await createEvent({ type: 'trobada', title: 'Confirmat', start_date: '2027-07-01T10:00:00Z', location: 'Inca' });
    expect(events.value.map((e) => e.id)).toEqual([11]);

    // Active filter: pending
    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [] });
    await fetchEvents('pending');

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      message: 'Creat',
      data: buildMockEvent({
        id: 12,
        confirmed: true,
        user_attendance_status: 'confirmed',
        start_date: '2027-07-02T10:00:00Z',
      }),
    });
    await createEvent({ type: 'trobada', title: 'Ja confirmat', start_date: '2027-07-02T10:00:00Z', location: 'Inca' });
    expect(events.value).toEqual([]);

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({
      message: 'Creat',
      data: buildMockEvent({
        id: 13,
        confirmed: false,
        user_attendance_status: 'pending',
        start_date: '2027-07-02T10:00:00Z',
      }),
    });
    await createEvent({ type: 'trobada', title: 'Pendent', start_date: '2027-07-02T10:00:00Z', location: 'Inca' });
    expect(events.value.map((e) => e.id)).toEqual([13]);
  });
});
