export type EventType = 'trobada' | 'assaig' | 'reunio';

export type AttendanceStatus = 'pending' | 'confirmed' | 'declined';

export type EventFilter = 'all' | 'confirmed' | 'pending';

export type EventTypeFilter = 'all' | EventType;

export interface EventItineraryItem {
  time: string;
  title: string;
  location?: string | null;
}

export interface EventAttendeeSummary {
  id: number;
  name: string;
  surname: string | null;
  avatar: string | null;
  companions_count: number;
  performance_role: string | null;
}

export interface EventAttendanceDetail {
  status: AttendanceStatus;
  companions_count: number;
  performance_role: string | null;
  lunch_attending: boolean;
  notes: string | null;
}

export interface EventSourceColla {
  id: number;
  name: string;
  api_url: string;
  logo_url: string | null;
}

export interface SharedCollaDeliveryResult {
  colla_id: number;
  colla_name: string;
  status: 'synced' | 'failed';
  error: string | null;
}

export interface EventItem {
  id: number;
  title: string;
  description: string | null;
  image: string | null;
  itinerary: EventItineraryItem[];
  type: EventType;
  start_date: string;
  end_date: string | null;
  attendance_deadline: string | null;
  location: string;
  address?: string | null;
  map_url: string | null;
  is_public: boolean;
  source_colla?: EventSourceColla | null;
  shared_colla_ids?: number[];
  confirmed: boolean;
  user_attendance_status: AttendanceStatus;
  user_attendance: EventAttendanceDetail | null;
  attendees_count: number;
  carriers_count: number;
  musicians_count: number;
  attendees?: EventAttendeeSummary[];
  created_at: string | null;
  updated_at: string | null;
}

export interface UpdateEventAttendancePayload {
  status: AttendanceStatus;
  companions_count?: number;
  performance_role?: string | null;
  lunch_attending?: boolean;
  notes?: string | null;
}

export interface CreateEventPayload {
  type: EventType;
  title: string;
  start_date: string;
  end_date?: string | null;
  attendance_deadline?: string | null;
  location: string;
  address?: string | null;
  description?: string | null;
  map_url?: string | null;
  itinerary?: EventItineraryItem[];
  image?: File | null;
  trusted_colla_ids?: number[];
}

export interface UpdateEventPayload extends CreateEventPayload {
  remove_image?: boolean;
}
