import { isGenericCollaMode } from '@/services/collas';
import { syncRouteSystemBars } from '@/services/systemBars';
import { createRouter, createWebHistory } from '@ionic/vue-router';
import { useAuth } from '@shared/composables/useAuth';
import { getApiBaseUrl, getStoredToken } from '@shared/utils/api';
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
    component: () => import('@/views/ConnectColla/ConnectCollaPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login/LoginPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/Register/RegisterPage.vue'),
    meta: { guestOnly: true },
  },
  {
    path: '/tabs/',
    component: TabsPage,
    children: [
      { path: '', redirect: '/tabs/home' },
      { path: 'home', component: () => import('@/views/Home/HomePage.vue') },
      { path: 'tab1', redirect: '/tabs/home' },
      { path: 'gallery', component: () => import('@/views/Gallery/GalleryPage.vue') },
      { path: 'profile', component: () => import('@/views/Profile/ProfilePage.vue') },
    ],
  },
  {
    path: '/admin/users',
    name: 'AdminUsers',
    component: () => import('@/views/AdminUsers/AdminUsersPage.vue'),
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
  const isPublicRoute = Boolean(to.meta.guestOnly);

  // En APK genèrica sense colla configurada, redirigeix a la pantalla de connexió
  if (isGenericCollaMode() && !token && !getApiBaseUrl() && to.name !== 'ConnectColla') {
    return next({ name: 'ConnectColla' });
  }

  // Si no té token i intenta accedir a qualsevol ruta privada
  if (!token && !isPublicRoute) return next({ name: 'Login' });

  // Si ja té sessió iniciada i va a login o registre
  if (token && to.meta.guestOnly) return next('/tabs/home');

  // Si té sessió activa i no s'ha carregat l'usuari en memòria
  if (token && !isPublicRoute) {
    const { user, fetchUser } = useAuth();
    if (!user.value) {
      await fetchUser();
    }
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
