import { createApp } from 'vue';
import App from './App.vue';
import { loadConfig } from './config';
import { createAppRouter } from './router';
import { createApiClient } from './services/api';
import { createWompiClient } from './services/wompi';
import { createAppStore, storeKey } from './store';
import './styles.css';

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const config = loadConfig(import.meta.env);
const api = createApiClient(config);
const store = createAppStore({
  api,
  wompi: createWompiClient(config, () => api.getTokenizationKey()),
  now: () => new Date(),
  newId: () => crypto.randomUUID(),
  storage: safeStorage(),
});

createApp(App).use(createAppRouter()).use(store, storeKey).mount('#app');
