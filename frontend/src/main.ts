import { createApp } from 'vue';
import App from '@/App.vue';
import { loadConfig } from '@/config';
import { createAppRouter } from '@/router';
import { createApiClient } from '@/services/api/create-api-client';
import { createCardTokenizer } from '@/services/payments/create-card-tokenizer';
import { createPaymentConfigLoader } from '@/services/payments/payment-config.loader';
import { createAppStore, storeKey } from '@/store';
import { bootTarget } from '@/store/resume/boot-target';
import './styles.css';

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const config = loadConfig({ VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL });
const api = createApiClient(config);
const paymentConfig = createPaymentConfigLoader(() => api.getPaymentConfig());
const store = createAppStore({
  api,
  tokenizer: createCardTokenizer(paymentConfig),
  paymentConfig,
  now: () => new Date(),
  newId: () => crypto.randomUUID(),
  storage: safeStorage(),
});

const router = createAppRouter();
const app = createApp(App).use(router).use(store, storeKey);

const bootRoute = router.resolve(router.options.history.location);
const target = bootTarget(store.state, bootRoute.name);
if (target) await router.replace(target);
await router.isReady();

app.mount('#app');
