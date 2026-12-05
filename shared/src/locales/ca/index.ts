import { branding } from './branding';
import { common } from './common';
import { domain } from './domain';
import { events } from './events';
import { feedback } from './feedback';
import { validation } from './validation';

export const sharedCa = {
  branding,
  common,
  validation,
  domain,
  events,
  feedback,
} as const;

export type SharedLocaleSchema = typeof sharedCa;
export { branding, common, domain, events, feedback, validation };
