import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sharedCa } from '../../locales/ca';
import type { EventItem } from '../../types/events';
import * as apiModule from '../../utils/api';
import { useEvents } from '../useEvents';

vi.mock('../../utils/api', async () => {
  const actual = await vi.importActual<typeof import('../../utils/api')>('../../utils/api');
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

  it('fetches upcoming events via GET /api/events and updates state', async () => {
    const mockEvents = [buildMockEvent({ id: 1 }), buildMockEvent({ id: 2, title: 'Assaig general' })];

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: mockEvents });

    const { fetchEvents, events, isLoading, error } = useEvents();
    const result = await fetchEvents();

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

  it('fetches single event detail via GET /api/events/:id and updates matching item', async () => {
    const summary = buildMockEvent({ id: 1 });
    const detailed = buildMockEvent({
      id: 1,
      attendees: [
        { id: 2, name: 'Miquel', surname: 'Pons', avatar: null, companions_count: 0, performance_role: 'Portadors' },
      ],
    });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [summary] });
    const { fetchEvents, fetchEvent, events } = useEvents();
    await fetchEvents();

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: detailed });
    const result = await fetchEvent(1);

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/events/1');
    expect(result).toEqual(detailed);
    expect(events.value[0].attendees).toHaveLength(1);
  });

  it('sets error state when fetchEvents fails', async () => {
    const errorMessage = sharedCa.feedback.eventsFetchError;
    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error(errorMessage));

    const { fetchEvents, error, isLoading } = useEvents();

    await expect(fetchEvents()).rejects.toThrow(errorMessage);
    expect(error.value).toBe(errorMessage);
    expect(isLoading.value).toBe(false);
  });

  it('updates attendance via PUT /api/events/:id/attendance and refreshes matching event', async () => {
    const initial = buildMockEvent({ id: 1, confirmed: false, attendees_count: 10, carriers_count: 6 });
    const updated = buildMockEvent({
      id: 1,
      confirmed: true,
      user_attendance_status: 'confirmed',
      attendees_count: 11,
      carriers_count: 7,
    });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [initial] });
    const { fetchEvents, updateAttendance, events } = useEvents();
    await fetchEvents();

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: '', data: updated });

    const pendingRequest = updateAttendance(1, { status: 'confirmed' });

    expect(events.value[0].confirmed).toBe(true);
    expect(events.value[0].user_attendance_status).toBe('confirmed');

    const result = await pendingRequest;

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/events/1/attendance', {
      method: 'PUT',
      body: JSON.stringify({ status: 'confirmed' }),
    });
    expect(result).toEqual(updated);
    expect(events.value[0]).toEqual(updated);
  });

  it('rolls back optimistic attendance update when PUT /api/events/:id/attendance fails', async () => {
    const initial = buildMockEvent({ id: 1, confirmed: false, user_attendance_status: 'pending' });
    const errorMessage = sharedCa.feedback.eventAttendanceUpdateError;

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [initial] });
    const { fetchEvents, updateAttendance, events, error } = useEvents();
    await fetchEvents();

    vi.mocked(apiModule.apiFetch).mockRejectedValueOnce(new Error(errorMessage));

    const pendingRequest = updateAttendance(1, { status: 'declined' });
    expect(events.value[0].user_attendance_status).toBe('declined');

    await expect(pendingRequest).rejects.toThrow(errorMessage);
    expect(events.value[0]).toEqual(initial);
    expect(error.value).toBe(errorMessage);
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

  it('sends FormData when creating a trobada with a poster image', async () => {
    const poster = new File(['img'], 'cartell.webp', { type: 'image/webp' });
    const created = buildMockEvent({ id: 3, type: 'trobada', image: '/storage/events/cartell.webp' });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Creat', data: created });
    const { createEvent } = useEvents();
    await createEvent({
      type: 'trobada',
      title: 'Trobada amb cartell',
      start_date: '2027-03-01T09:30:00Z',
      location: 'Inca',
      itinerary: [{ time: '09:30h', title: 'Plantada', location: 'Plaça' }],
      image: poster,
    });

    expect(apiModule.apiFetch).toHaveBeenCalledWith(
      '/api/admin/events',
      expect.objectContaining({ method: 'POST', body: expect.any(FormData) }),
    );
  });

  it('updates an event via PUT or POST _method=PUT and resorts list', async () => {
    const initial = buildMockEvent({ id: 1, title: 'Original', start_date: '2027-01-10T10:00:00Z' });
    const other = buildMockEvent({ id: 2, title: 'Segon', start_date: '2027-02-10T10:00:00Z' });
    const updated = buildMockEvent({ id: 1, title: 'Actualitzat', start_date: '2027-03-10T10:00:00Z' });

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

    expect(apiModule.apiFetch).toHaveBeenLastCalledWith(
      '/api/admin/events/1',
      expect.objectContaining({ method: 'POST', body: expect.any(FormData) }),
    );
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

  it('excludes created or updated events that do not match the active type or upcoming filter', async () => {
    const existingAssaig = buildMockEvent({ id: 1, type: 'assaig', start_date: '2027-02-10T18:00:00Z' });
    const createdTrobada = buildMockEvent({ id: 2, type: 'trobada', start_date: '2027-02-12T10:00:00Z' });
    const movedToPast = buildMockEvent({ id: 1, type: 'assaig', start_date: '2020-01-01T18:00:00Z' });

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ data: [existingAssaig] });
    const { fetchEvents, createEvent, updateEvent, events } = useEvents();
    await fetchEvents('all', 'assaig');

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Creat', data: createdTrobada });
    await createEvent({
      type: 'trobada',
      title: 'Trobada fora de filtre',
      start_date: '2027-02-12T10:00:00Z',
      location: 'Inca',
    });
    expect(events.value.map((e) => e.id)).toEqual([1]);

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({ message: 'Actualitzat', data: movedToPast });
    await updateEvent(1, {
      type: 'assaig',
      title: 'Assaig passat',
      start_date: '2020-01-01T18:00:00Z',
      location: 'Inca',
    });
    expect(events.value).toEqual([]);
  });
});
