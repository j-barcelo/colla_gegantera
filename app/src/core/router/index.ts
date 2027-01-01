import { isGenericCollaMode } from '@/core/services/collas';
import { syncRouteSystemBars } from '@/core/services/systemBars';
import { createRouter, createWebHistory } from '@ionic/vue-router';
import { useAuth } from '@/modules/auth/composables/useAuth';
import { getApiBaseUrl, getStoredToken } from '@shared/core/utils/api';
import type { NavigationGuardNext, RouteLocationNormalized, RouteRecordRaw } from 'vue-router';
import TabsPage from '../views/Tabs/TabsPage.vue';

const routes: Array<RouteRecordRaw> = [
  {
    path: '/',
    redirect: '/tabs/home',
  },
  {
    path: '/connect',
    name: 'ConnectColla',
    component: () => import('@/modules/auth/views/ConnectColla/ConnectCollaPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/modules/auth/views/Login/LoginPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/modules/auth/views/Register/RegisterPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/forgot-password',
    name: 'ForgotPassword',
    component: () => import('@/modules/auth/views/ForgotPassword/ForgotPasswordPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/tabs/',
    component: TabsPage,
    children: [
      { path: '', redirect: '/tabs/home' },
      { path: 'home', component: () => import('@/modules/events/views/Home/HomePage.vue') },
      { path: 'gallery', component: () => import('@/modules/gallery/views/Gallery/GalleryPage.vue') },
      { path: 'profile', component: () => import('@/modules/profile/views/Profile/ProfilePage.vue') },
    ],
  },
  {
    path: '/admin',
    name: 'Admin',
    component: () => import('@/modules/admin/views/Admin/AdminPage.vue'),
    meta: { requiresAdmin: true },
  },
];

const getRouterBase = (): string => {
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL(document.baseURI).pathname;
  }

  return import.meta.env.BASE_URL;
};

const router = createRouter({
  history: createWebHistory(getRouterBase()),
  routes,
});

router.beforeEach(async (to: RouteLocationNormalized, _from: RouteLocationNormalized, next: NavigationGuardNext) => {
  const token = getStoredToken();
  const isGuestOnly = Boolean(to.meta.guestOnly);

  // En APK genèrica sense colla configurada, redirigeix a la pantalla de connexió
  if (isGenericCollaMode() && !token && !getApiBaseUrl() && to.name !== 'ConnectColla') {
    return next({ name: 'ConnectColla' });
  }

  // Si no té token i intenta accedir a qualsevol ruta privada
  if (!token && !isGuestOnly) return next({ name: 'Login' });

  // Si ja té sessió iniciada i va a una ruta com login o regiter
  if (token && isGuestOnly) return next('/tabs/home');

  // Si té sessió activa i no s'ha carregat l'usuari en memòria
  if (token && !isGuestOnly) {
    const { user, fetchUser } = useAuth();
    if (!user.value) await fetchUser();
  }

  // Si requereix permisos d'administrador
  if (to.meta.requiresAdmin) {
    const { user } = useAuth();
    if (user.value?.role !== 'admin') return next('/tabs/home');
  }

  next();
});

router.afterEach((to: RouteLocationNormalized) => {
  void syncRouteSystemBars(to.path);
});

export default router;
