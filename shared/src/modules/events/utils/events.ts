import type { EventAttendeeSummary } from '../types/events';

export interface EventLocationParts {
  town: string;
  address: string;
}

/**
 * Split an event location and optional street address into town and address parts.
 */
export function splitEventLocation(location: string, address?: string | null): EventLocationParts {
  const rawLocation = location.trim();
  const rawAddress = address?.trim();

  if (rawAddress) {
    return { town: rawLocation, address: rawAddress };
  }

  const commaIndex = rawLocation.indexOf(',');
  if (commaIndex !== -1) {
    return {
      town: rawLocation.slice(0, commaIndex).trim(),
      address: rawLocation.slice(commaIndex + 1).trim(),
    };
  }

  return { town: rawLocation, address: '' };
}

/**
 * Format event attendees into newline-separated plain text for clipboard copy.
 */
export function formatAttendeesClipboardText(attendees: EventAttendeeSummary[]): string {
  return attendees
    .map((attendee) => {
      const fullName = [attendee.name, attendee.surname].filter(Boolean).join(' ');
      const companions = attendee.companions_count > 0 ? ` +${attendee.companions_count}` : '';
      return `${fullName}${companions}`;
    })
    .join('\n');
}
