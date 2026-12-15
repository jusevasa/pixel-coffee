import {
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
  type Router,
  type RouterHistory,
} from 'vue-router';

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'collection', component: () => import('@/views/CollectionView.vue') },
  { path: '/obras/:slug', name: 'product', component: () => import('@/views/ProductView.vue') },
  { path: '/pedidos/:id', name: 'order', component: () => import('@/views/OrderView.vue') },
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
  return createRouter({ history, routes });
}
