import { describe, expect, it } from 'vitest';
import {
  buildMonthGrid,
  formatCompactEventDate,
  formatDateKeyLabel,
  formatEventDateParts,
  formatEventFullDate,
  formatMonthHeader,
  getMonthLabels,
  getWeekdayLabels,
  parseMonthKey,
  toDateTimeLocalInput,
  toLocalDateKey,
  toMonthKey,
} from '../../../../src/core/utils/date';

describe('date.ts utils', () => {
  describe('formatEventDateParts', () => {
    it('formats valid ISO date using default ca-ES locale', () => {
      const isoDate = '2026-03-05T09:05:00';
      const parsed = new Date(isoDate);
      const expectedMonth = new Intl.DateTimeFormat('ca-ES', { month: 'long' }).format(parsed).toUpperCase();
      const expectedTime = new Intl.DateTimeFormat('ca-ES', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(parsed);

      expect(formatEventDateParts(isoDate)).toEqual({
        dayNumber: '05',
        monthName: expectedMonth,
        time: expectedTime,
      });
    });

    it('formats valid ISO date using a custom locale', () => {
      const isoDate = '2026-07-15T18:30:00';
      const parsed = new Date(isoDate);
      const expectedMonth = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(parsed).toUpperCase();

      const parts = formatEventDateParts(isoDate, 'en-US');
      expect(parts.dayNumber).toBe('15');
      expect(parts.monthName).toBe(expectedMonth);
    });

    it('returns fallback placeholders for invalid date strings', () => {
      expect(formatEventDateParts('invalid-date')).toEqual({
        dayNumber: '--',
        monthName: '',
        time: '--:--',
      });
    });
  });

  describe('formatEventFullDate', () => {
    it('formats valid ISO date into a long date with default ca-ES locale', () => {
      const isoDate = '2026-03-05T09:05:00';
      const expected = new Intl.DateTimeFormat('ca-ES', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(isoDate));

      expect(formatEventFullDate(isoDate)).toBe(expected);
    });

    it('formats valid ISO date with a custom locale', () => {
      const isoDate = '2026-07-15T18:30:00';
      const expected = new Intl.DateTimeFormat('en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(isoDate));

      expect(formatEventFullDate(isoDate, 'en-US')).toBe(expected);
    });

    it('returns empty string for invalid date strings', () => {
      expect(formatEventFullDate('not-a-date')).toBe('');
    });
  });

  describe('toDateTimeLocalInput', () => {
    it('returns empty string for null, undefined, empty, or invalid dates', () => {
      expect(toDateTimeLocalInput(null)).toBe('');
      expect(toDateTimeLocalInput(undefined)).toBe('');
      expect(toDateTimeLocalInput('')).toBe('');
      expect(toDateTimeLocalInput('invalid-date')).toBe('');
    });

    it('formats local date with zero-padded single-digit month, day, hours and minutes', () => {
      const localDate = new Date(2026, 2, 5, 8, 7);
      expect(toDateTimeLocalInput(localDate.toISOString())).toBe('2026-03-05T08:07');
    });
  });

  describe('calendar helpers', () => {
    it('formats month keys and parses valid or fallback month keys', () => {
      expect(toMonthKey(2026, 0)).toBe('2026-01');
      expect(toMonthKey(2026, 11)).toBe('2026-12');

      expect(parseMonthKey('2026-03')).toEqual({ year: 2026, month: 2 });
      expect(parseMonthKey('2026-11-15')).toEqual({ year: 2026, month: 10 });
      expect(parseMonthKey('bad-key', new Date(2025, 4, 10))).toEqual({ year: 2025, month: 4 });
    });

    it('formats local date keys from Date or ISO string and handles invalid input', () => {
      expect(toLocalDateKey(new Date(2024, 10, 4))).toBe('2024-11-04');
      expect(toLocalDateKey('2026-03-05T09:05:00')).toBe('2026-03-05');
      expect(toLocalDateKey('invalid')).toBe('');
    });

    it('builds a Monday-first month grid with outside days, metadata, and today flag', () => {
      // November 2024 starts on Friday -> 4 leading days (Oct 28-31) + 30 days + 1 trailing day (Dec 1) = 35 cells
      const cells = buildMonthGrid(2024, 10, new Date(2024, 10, 4));
      expect(cells).toHaveLength(35);
      expect(cells[0]).toEqual({
        key: '2024-10-28',
        day: 28,
        year: 2024,
        month: 9,
        isOutsideMonth: true,
        isToday: false,
      });
      expect(cells[4]).toEqual({
        key: '2024-11-01',
        day: 1,
        year: 2024,
        month: 10,
        isOutsideMonth: false,
        isToday: false,
      });
      expect(cells[7]).toEqual({
        key: '2024-11-04',
        day: 4,
        year: 2024,
        month: 10,
        isOutsideMonth: false,
        isToday: true,
      });
      expect(cells[34]).toEqual({
        key: '2024-12-01',
        day: 1,
        year: 2024,
        month: 11,
        isOutsideMonth: true,
        isToday: false,
      });

      // Sunday-start month (December 2024) has 6 leading days -> 42 cells
      expect(buildMonthGrid(2024, 11, new Date(2024, 11, 1))).toHaveLength(42);
    });

    it('formats capitalized month header, 12 month labels, 7 weekday labels, and date key labels', () => {
      const expectedNov = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date(2024, 10, 1));
      expect(formatMonthHeader(2024, 10, 'en-US')).toEqual({
        monthName: expectedNov.charAt(0).toUpperCase() + expectedNov.slice(1),
        year: '2024',
      });

      const weekdays = getWeekdayLabels('en-US');
      expect(weekdays).toHaveLength(7);
      expect(weekdays[0]).toBe('Mon');
      expect(weekdays[6]).toBe('Sun');

      const months = getMonthLabels('en-US');
      expect(months).toHaveLength(12);
      expect(months[0]).toBe('Jan');
      expect(months[11]).toBe('Dec');

      const expectedLabel = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long' }).format(
        new Date(2026, 0, 10),
      );
      expect(formatDateKeyLabel('2026-01-10', 'en-US')).toBe(expectedLabel);
      expect(formatDateKeyLabel('not-a-key')).toBe('not-a-key');
    });

    it('formats compact event date for valid and invalid inputs', () => {
      const compact = formatCompactEventDate('2024-11-05T09:30:00', 'en-US');
      expect(compact).toEqual({
        weekdayShort: 'Tue',
        dayNumber: '05',
        time: '09:30',
      });

      expect(formatCompactEventDate('invalid')).toEqual({
        weekdayShort: '',
        dayNumber: '--',
        time: '--:--',
      });
    });
  });
});
