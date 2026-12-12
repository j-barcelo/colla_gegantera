import { describe, expect, it } from 'vitest';
import { formatEventDateParts, formatEventFullDate, toDateTimeLocalInput } from '../../../../src/core/utils/date';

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
});
