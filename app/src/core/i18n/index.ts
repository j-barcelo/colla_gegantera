import { setApiLocale } from '@shared/core/utils/api';
import { createI18n } from 'vue-i18n';
import { appCa, type AppLocaleSchema } from '@/locales';

export const i18n = createI18n<[AppLocaleSchema], 'ca', false>({
  legacy: false,
  locale: 'ca',
  fallbackLocale: 'ca',
  messages: {
    ca: appCa,
  },
});

setApiLocale(i18n.global.locale.value);

export default i18n;

