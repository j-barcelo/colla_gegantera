export interface EventDateParts {
  dayNumber: string;
  monthName: string;
  time: string;
}

export interface CalendarDay {
  key: string;
  day: number;
  year: number;
  month: number;
  isOutsideMonth: boolean;
  isToday: boolean;
}

const pad2 = (value: number): string => String(value).padStart(2, '0');

const capitalize = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

const formatLocalTime = (date: Date, locale: string): string =>
  new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false }).format(date);

/**
 * Format a year and 0-based month into a `YYYY-MM` key.
 */
export function toMonthKey(year: number, month: number): string {
  return `${year}-${pad2(month + 1)}`;
}

/**
 * Parse a `YYYY-MM` (or `YYYY-MM-DD`) key into `{ year, month }` (0-based month), falling back to `fallback`.
 */
export function parseMonthKey(value: string, fallback: Date = new Date()): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})/.exec(value);
  if (match) return { year: Number(match[1]), month: Number(match[2]) - 1 };

  return { year: fallback.getFullYear(), month: fallback.getMonth() };
}

/**
 * Format a Date or ISO date string into a local `YYYY-MM-DD` key.
 */
export function toLocalDateKey(input: Date | string): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';

  return `${toMonthKey(date.getFullYear(), date.getMonth())}-${pad2(date.getDate())}`;
}

/**
 * Build a Monday-first month grid (35 or 42 cells) for the given year and 0-based month.
 */
export function buildMonthGrid(year: number, month: number, today: Date = new Date()): CalendarDay[] {
  const todayKey = toLocalDateKey(today);
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: CalendarDay[] = [];
  for (let index = 0; index < totalCells; index++) {
    const cellDate = new Date(year, month, 1 - startOffset + index);
    const key = toLocalDateKey(cellDate);
    cells.push({
      key,
      day: cellDate.getDate(),
      year: cellDate.getFullYear(),
      month: cellDate.getMonth(),
      isOutsideMonth: cellDate.getMonth() !== month,
      isToday: key === todayKey,
    });
  }

  return cells;
}

/**
 * Return capitalized month name and year string for a calendar header.
 */
export function formatMonthHeader(year: number, month: number, locale = 'ca-ES'): { monthName: string; year: string } {
  const rawMonth = new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(year, month, 1));

  return { monthName: capitalize(rawMonth), year: String(year) };
}

/**
 * Return 7 localized short weekday labels starting on Monday (e.g. `dl.`, `dm.`, ...).
 */
export function getWeekdayLabels(locale = 'ca-ES'): string[] {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  // 2024-01-01 is a Monday
  return Array.from({ length: 7 }, (_, index) => formatter.format(new Date(2024, 0, 1 + index)));
}

/**
 * Return 12 capitalized localized short month labels (January to December).
 */
export function getMonthLabels(locale = 'ca-ES'): string[] {
  const formatter = new Intl.DateTimeFormat(locale, { month: 'short' });
  return Array.from({ length: 12 }, (_, index) => capitalize(formatter.format(new Date(2024, index, 1))));
}

/**
 * Format a `YYYY-MM-DD` key into a readable day/month label (e.g. `10 de gener`).
 */
export function formatDateKeyLabel(dateKey: string, locale = 'ca-ES'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;

  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(date);
}

/**
 * Format an ISO 8601 date string into compact calendar list parts (e.g. `dg.`, `10`, `09:30`).
 */
export function formatCompactEventDate(
  isoDate: string,
  locale = 'ca-ES',
): { weekdayShort: string; dayNumber: string; time: string } {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return { weekdayShort: '', dayNumber: '--', time: '--:--' };

  return {
    weekdayShort: new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date),
    dayNumber: pad2(date.getDate()),
    time: formatLocalTime(date, locale),
  };
}

/**
 * Format an ISO 8601 date string into display parts for event cards.
 */
export function formatEventDateParts(isoDate: string, locale = 'ca-ES'): EventDateParts {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) return { dayNumber: '--', monthName: '', time: '--:--' };

  return {
    dayNumber: pad2(date.getDate()),
    monthName: new Intl.DateTimeFormat(locale, { month: 'long' }).format(date).toUpperCase(),
    time: formatLocalTime(date, locale),
  };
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

  return `${toLocalDateKey(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}
