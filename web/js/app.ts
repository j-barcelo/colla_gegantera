// web/js/app.ts
import faviconSvg from '@shared/assets/icons/favicon.svg';
import logoCollaSvg from '@shared/assets/images/logo-colla.svg';
import { apiFetch } from '@shared/core/utils/api';
import { i18n } from '@shared/modules/i18n/instance';
import { createApp } from 'vue';
import InstallWizard from './components/InstallWizard/InstallWizard.vue';

// Inserir actius compartits a la pàgina
const logoEl = document.getElementById('colla-logo') as HTMLImageElement | null;
if (logoEl && !logoEl.src) logoEl.src = logoCollaSvg;

// Inserir favicon dinàmicament
const linkFavicon = document.createElement('link');
linkFavicon.rel = 'icon';
linkFavicon.type = 'image/svg+xml';
linkFavicon.href = faviconSvg;
document.head.appendChild(linkFavicon);

// Muntar l'assistent d'instal·lació inicial (/install) si és present al DOM
const installMountEl = document.getElementById('install-app');
if (installMountEl) {
  const action = installMountEl.dataset.action ?? '/install';
  const testDatabaseUrl = installMountEl.dataset.testDbUrl ?? '/install/test-database';
  const csrfToken = installMountEl.dataset.csrf ?? '';
  const initialAppUrl = installMountEl.dataset.appUrl ?? window.location.origin;
  const initialOld = installMountEl.dataset.old
    ? (JSON.parse(installMountEl.dataset.old) as Record<string, string | null>)
    : {};
  const initialErrors = installMountEl.dataset.errors
    ? (JSON.parse(installMountEl.dataset.errors) as Record<string, string[]>)
    : {};
  const messages = installMountEl.dataset.messages
    ? (JSON.parse(installMountEl.dataset.messages) as Record<string, string>)
    : {};

  createApp(InstallWizard, {
    action,
    testDatabaseUrl,
    csrfToken,
    initialAppUrl,
    initialOld,
    initialErrors,
    messages,
  })
    .use(i18n)
    .mount(installMountEl);
}

// Carregar missatge de l'API de prova a la pàgina d'inici
const statusLabelEl = document.getElementById('api-status-label');
const statusEl = document.getElementById('api-status');
const timestampEl = document.getElementById('api-timestamp');

interface MessageResponse {
  message: string;
  timestamp: string;
}

if (statusEl) {
  try {
    const data = await apiFetch<MessageResponse>('/api/message');
    if (statusLabelEl) statusLabelEl.hidden = false;
    statusEl.textContent = data.message;
    if (timestampEl) timestampEl.textContent = `${timestampEl.dataset.prefix ?? ''}${data.timestamp}`;
  } catch (err: unknown) {
    statusEl.textContent = statusEl.dataset.errorMessage ?? '';

    console.error('Error carregant API:', err);
  }
}
