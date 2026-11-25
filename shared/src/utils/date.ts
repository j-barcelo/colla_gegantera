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

  if (Number.isNaN(date.getTime())) {
    return {dayNumber: '--',  monthName: '', time: '--:--'};
  }

  const dayNumber = String(date.getDate()).padStart(2, '0');
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long' }).format(date).toUpperCase();
  const time = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return { dayNumber, monthName, time };
}
