import { createApp } from 'vue';
import type { Router, RouterHistory } from 'vue-router';
import type { Store } from 'vuex';
import App from '@/App.vue';
import { loadConfig } from '@/config';
import { createAppRouter } from '@/router';
import { createApiClient } from '@/services/api/create-api-client';
import { createCardTokenizer } from '@/services/payments/create-card-tokenizer';
import { createPaymentConfigLoader } from '@/services/payments/payment-config.loader';
import { createAppStore, type RootState, storeKey } from '@/store';
import { LEGACY_STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { safeRemoveItem } from '@/store/persistence/safe-storage';
import { bootTarget } from '@/store/resume/boot-target';

export interface BootOptions {
  env: { VITE_API_BASE_URL?: string };
  storage: Storage | null;
  storageEvents?: EventTarget | null;
  fetchFn?: typeof fetch;
  target: string | Element;
  history?: RouterHistory;
}

export interface BootResult {
  router: Router;
  store: Store<RootState>;
}

export async function boot(options: BootOptions): Promise<BootResult> {
  const config = loadConfig({ VITE_API_BASE_URL: options.env.VITE_API_BASE_URL });
  const api = createApiClient(config, options.fetchFn);
  const paymentConfig = createPaymentConfigLoader(() => api.getPaymentConfig());
  safeRemoveItem(options.storage, LEGACY_STORAGE_KEY);
  const store = createAppStore({
    api,
    tokenizer: createCardTokenizer(paymentConfig),
    paymentConfig,
    now: () => new Date(),
    newId: () => crypto.randomUUID(),
    storage: options.storage,
    storageEvents: options.storageEvents ?? null,
  });

  const router = createAppRouter(options.history);
  const app = createApp(App).use(router).use(store, storeKey);

  const bootRoute = router.resolve(router.options.history.location);
  const target = bootTarget(store.state, bootRoute.name);
  if (target) await router.replace(target);
  await router.isReady();

  app.mount(options.target);
  return { router, store };
}
