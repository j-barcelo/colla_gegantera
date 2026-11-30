export interface EventDateParts {
  dayNumber: string;
  monthName: string;
  time: string;
}

/**
 * Format an ISO 8601 date string into display parts for event cards.
 */
export function formatEventDateParts(isoDate: string, locale = 'ca-ES'): EventDateParts {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) return { dayNumber: '--', monthName: '', time: '--:--' };

  const dayNumber = String(date.getDate()).padStart(2, '0');
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long' }).format(date).toUpperCase();
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false }).format(date);

  return { dayNumber, monthName, time };
}

/**
 * Format an ISO 8601 date string into a long human-readable date (e.g. "25 gener de 2024").
 */
export function formatEventFullDate(isoDate: string, locale = 'ca-ES'): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

/**
 * Format an ISO 8601 date string into a local `YYYY-MM-DDTHH:mm` value for `datetime-local` inputs.
 */
export function toDateTimeLocalInput(isoDate: string | null | undefined): string {
  if (!isoDate) return '';

  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (val: number): string => String(val).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
