import {
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
  type Router,
  type RouterHistory,
} from 'vue-router';
import { installRouteFocus } from '@/lib/route-focus';
import { installObraTransitions } from '@/lib/view-transition';

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'collection', component: () => import('@/views/CollectionView.vue') },
  { path: '/obras/:slug', name: 'product', component: () => import('@/views/ProductView.vue') },
  {
    path: '/pedidos/:id',
    name: 'order',
    meta: { header: 'pay' },
    component: () => import('@/views/OrderView.vue'),
  },
  {
    path: '/pago',
    name: 'pay',
    meta: { header: 'pay' },
    component: () => import('@/views/PayView.vue'),
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
  },
];

export function createAppRouter(history: RouterHistory = createWebHistory()): Router {
  const router = createRouter({
    history,
    routes,
    scrollBehavior(to, from, saved) {
      if (saved) return saved;
      if (to.name === 'product' && from.name !== 'product') return { top: 0 };
      return false;
    },
  });
  installObraTransitions(router);
  installRouteFocus(router);
  return router;
}
