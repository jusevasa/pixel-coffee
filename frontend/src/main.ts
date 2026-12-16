import { boot } from '@/boot';
import './styles.css';

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

await boot({
  env: { VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL },
  storage: safeStorage(),
  storageEvents: window,
  languages: navigator.languages,
  target: '#app',
});
