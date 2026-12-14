import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export function loadDotEnv(): void {
  const file = resolve(__dirname, '..', '..', '..', '.env');
  if (existsSync(file)) process.loadEnvFile(file);
}
