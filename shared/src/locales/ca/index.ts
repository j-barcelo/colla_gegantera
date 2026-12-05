import { common } from './common';
import { domain } from './domain';
import { events } from './events';
import { feedback } from './feedback';
import { validation } from './validation';

export const sharedCa = {
  common,
  validation,
  domain,
  events,
  feedback,
} as const;

export type SharedLocaleSchema = typeof sharedCa;
export { common, domain, events, feedback, validation };

