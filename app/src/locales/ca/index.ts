import { sharedCa } from '@shared/locales';
import { adminUsers } from './adminUsers';
import { auth } from './auth';
import { events } from './events';
import { gallery } from './gallery';
import { home } from './home';
import { navigation } from './navigation';
import { profile } from './profile';

export const appCa = {
  ...sharedCa,
  auth,
  navigation,
  home,
  gallery,
  profile,
  adminUsers,
  events,
} as const;

export type AppLocaleSchema = typeof appCa;
