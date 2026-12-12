import { describe, expect, it } from 'vitest';
import type { EventAttendeeSummary } from '../../../../../src/modules/events/types/events';
import { formatAttendeesClipboardText, splitEventLocation } from '../../../../../src/modules/events/utils/events';

describe('events.ts utils', () => {
  describe('splitEventLocation', () => {
    it('uses trimmed explicit address when provided', () => {
      expect(splitEventLocation('  Vic  ', '  Plaça Major, 1  ')).toEqual({
        town: 'Vic',
        address: 'Plaça Major, 1',
      });
    });

    it('splits location on first comma when address is missing or whitespace-only', () => {
      expect(splitEventLocation('  Mataró ,  Plaça de Santa Anna, 2  ')).toEqual({
        town: 'Mataró',
        address: 'Plaça de Santa Anna, 2',
      });

      expect(splitEventLocation('Vic, Plaça Major', '   ')).toEqual({
        town: 'Vic',
        address: 'Plaça Major',
      });

      expect(splitEventLocation('A, B')).toEqual({
        town: 'A',
        address: 'B',
      });
    });

    it('returns trimmed location and empty address when no comma or address is present', () => {
      expect(splitEventLocation('  Girona  ')).toEqual({
        town: 'Girona',
        address: '',
      });
    });
  });

  describe('formatAttendeesClipboardText', () => {
    it('formats attendees with optional surnames and companion counts separated by newlines', () => {
      const attendees: EventAttendeeSummary[] = [
        {
          id: 1,
          name: 'Anna',
          surname: 'Puig',
          avatar: null,
          companions_count: 2,
          performance_role: 'carrier',
        },
        {
          id: 2,
          name: 'Marc',
          surname: null,
          avatar: null,
          companions_count: 0,
          performance_role: 'musician',
        },
        {
          id: 3,
          name: 'Laia',
          surname: '',
          avatar: null,
          companions_count: 1,
          performance_role: null,
        },
      ];

      expect(formatAttendeesClipboardText(attendees)).toBe('Anna Puig +2\nMarc\nLaia +1');
    });

    it('returns empty string for empty attendees list', () => {
      expect(formatAttendeesClipboardText([])).toBe('');
    });
  });
});
