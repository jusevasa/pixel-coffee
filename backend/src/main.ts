import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { loadDotEnv } from '@/config/load-dot-env';
import { createApp } from './bootstrap';

async function main(): Promise<void> {
  loadDotEnv();
  const app = await createApp();
  const config = app.get<AppConfig>(APP_CONFIG);
  await app.listen(config.port);
}

void main();
