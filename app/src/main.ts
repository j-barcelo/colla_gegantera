import { createApp } from 'vue';
import App from './App.vue';
import router from './core/router';

import { IonicVue } from '@ionic/vue';

/* Core CSS required for Ionic components to work properly */
import '@ionic/vue/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';

/**
 * Ionic Dark Mode
 * -----------------------------------------------------
 * For more info, please see:
 * https://ionicframework.com/docs/theming/dark-mode
 */

/* @import '@ionic/vue/css/palettes/dark.always.css'; */
/* @import '@ionic/vue/css/palettes/dark.class.css'; */
import '@ionic/vue/css/palettes/dark.system.css';

/* Theme variables */
import { getApiBaseUrl, useBranding, useLocales } from '@shared';
import '@shared/styles/index.scss';
import { i18n } from './core/i18n';
import { isGenericCollaMode } from './core/services/collas';
import { initAppStorage } from './core/services/storage';
import { syncRouteSystemBars } from './core/services/systemBars';
import './core/theme/variables.scss';

const app = createApp(App).use(IonicVue, { swipeBackEnabled: false }).use(router).use(i18n);

await initAppStorage();
const { hydrateBranding, fetchBranding } = useBranding();
const { hydrateLocales, fetchLocalesConfig } = useLocales();
hydrateBranding();
hydrateLocales();
if (!isGenericCollaMode() || Boolean(getApiBaseUrl())) {
  void fetchBranding();
  void fetchLocalesConfig();
}
await router.isReady();
void syncRouteSystemBars(router.currentRoute.value.path);
app.mount('#app');
