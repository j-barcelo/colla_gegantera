import { common } from './common';
import { domain } from './domain';
import { feedback } from './feedback';
import { validation } from './validation';

export const sharedCa = {
  common,
  validation,
  domain,
  feedback,
} as const;

export type SharedLocaleSchema = typeof sharedCa;
export { common, domain, feedback, validation };

