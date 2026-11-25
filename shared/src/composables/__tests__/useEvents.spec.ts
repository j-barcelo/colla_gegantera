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
  edition: '23ª',
  title: "23ª Trobada de Gegants d'Inca",
  description: 'Plantada i cercavila.',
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

    vi.mocked(apiModule.apiFetch).mockResolvedValueOnce({message: '', data: updated});

    const result = await updateAttendance(1, { status: 'confirmed' });

    expect(apiModule.apiFetch).toHaveBeenCalledWith('/api/events/1/attendance', {
      method: 'PUT',
      body: JSON.stringify({ status: 'confirmed' }),
    });
    expect(result).toEqual(updated);
    expect(events.value[0]).toEqual(updated);
  });
});
