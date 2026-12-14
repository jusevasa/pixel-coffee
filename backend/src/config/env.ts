import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { readDbSsl } from './db-ssl';

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  db: {
    host: string;
    port: number;
    user: string;
    password: string;
    name: string;
    ssl: boolean;
    sslCaPath: string | null;
  };
  wompi: {
    apiUrl: string;
    publicKey: string;
    privateKey: string;
    integritySecret: string;
    eventsSecret: string;
  };
  mediaBaseUrl: string;
  serveMedia: boolean;
  originVerifySecret: string | null;
  trustProxy: boolean;
  reconciliationEnabled: boolean;
}

export const APP_CONFIG = Symbol('APP_CONFIG');

const NODE_ENVS = ['development', 'test', 'production'] as const;
const DEFAULT_WOMPI_API_URL = 'https://api-sandbox.co.uat.wompi.dev/v1';

export function loadConfig(env: NodeJS.ProcessEnv): AppConfig {
  const problems: string[] = [];
  const raw = (name: string): string | undefined => {
    const value = env[name]?.trim();
    return value === undefined || value === '' ? undefined : value;
  };
  const text = (name: string, fallback?: string): string => {
    const value = raw(name) ?? fallback;
    if (value === undefined) {
      problems.push(`${name} es obligatoria`);
      return '';
    }
    return value;
  };
  const integer = (name: string, fallback: number): number => {
    const value = raw(name);
    if (value === undefined) return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 0) {
      problems.push(`${name} debe ser un entero no negativo`);
      return fallback;
    }
    return parsed;
  };
  const bool = (name: string, fallback: boolean): boolean => {
    const value = raw(name);
    if (value === undefined) return fallback;
    if (value === 'true') return true;
    if (value === 'false') return false;
    problems.push(`${name} debe ser true o false`);
    return fallback;
  };

  const dbSsl = readDbSsl(env);
  problems.push(...dbSsl.problems);

  const nodeEnvValue = raw('NODE_ENV') ?? 'development';
  const nodeEnv = NODE_ENVS.find((candidate) => candidate === nodeEnvValue);
  if (nodeEnv === undefined) problems.push(`NODE_ENV debe ser ${NODE_ENVS.join(', ')}`);

  const config: AppConfig = {
    nodeEnv: nodeEnv ?? 'development',
    port: integer('PORT', 3000),
    db: {
      host: text('DB_HOST', 'localhost'),
      port: integer('DB_PORT', 5433),
      user: text('DB_USER'),
      password: text('DB_PASSWORD'),
      name: text('DB_NAME'),
      ssl: dbSsl.ssl,
      sslCaPath: dbSsl.sslCaPath,
    },
    wompi: {
      apiUrl: text('WOMPI_API_URL', DEFAULT_WOMPI_API_URL),
      publicKey: text('WOMPI_PUBLIC_KEY'),
      privateKey: text('WOMPI_PRIVATE_KEY'),
      integritySecret: text('WOMPI_INTEGRITY_SECRET'),
      eventsSecret: text('WOMPI_EVENTS_SECRET'),
    },
    mediaBaseUrl: text('MEDIA_BASE_URL', '/media'),
    serveMedia: bool('SERVE_MEDIA', false),
    originVerifySecret: raw('ORIGIN_VERIFY_SECRET') ?? null,
    trustProxy: bool('TRUST_PROXY', false),
    reconciliationEnabled: bool('RECONCILIATION_ENABLED', nodeEnv !== 'test'),
  };

  if (problems.length > 0) {
    throw new Error(`Configuración inválida:\n${problems.map((p) => `- ${p}`).join('\n')}`);
  }
  return config;
}

export function loadDotEnv(): void {
  const file = resolve(__dirname, '..', '..', '..', '.env');
  if (existsSync(file)) process.loadEnvFile(file);
}
