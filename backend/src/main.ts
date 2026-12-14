import { APP_CONFIG, AppConfig, loadDotEnv } from './config/env';
import { createApp } from './bootstrap';

async function main(): Promise<void> {
  loadDotEnv();
  const app = await createApp();
  const config = app.get<AppConfig>(APP_CONFIG);
  await app.listen(config.port);
}

void main();
