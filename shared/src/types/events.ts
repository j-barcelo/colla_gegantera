export type EventType = 'trobada' | 'assaig' | 'reunio';

export type AttendanceStatus = 'pending' | 'confirmed' | 'declined';

export type EventFilter = 'all' | 'confirmed' | 'pending';

export interface EventAttendanceDetail {
  status: AttendanceStatus;
  companions_count: number;
  performance_role: string | null;
  lunch_attending: boolean;
  notes: string | null;
}

export interface EventItem {
  id: number;
  edition: string | null;
  title: string;
  description: string | null;
  type: EventType;
  start_date: string;
  end_date: string | null;
  attendance_deadline: string | null;
  location: string;
  map_url: string | null;
  is_public: boolean;
  confirmed: boolean;
  user_attendance_status: AttendanceStatus;
  user_attendance: EventAttendanceDetail | null;
  attendees_count: number;
  carriers_count: number;
  musicians_count: number;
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
