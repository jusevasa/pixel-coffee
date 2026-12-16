import type { AppConfig } from '@/config/app-config';
import {
  DEFAULT_DB_HOST,
  DEFAULT_DB_PORT,
  DEFAULT_MEDIA_BASE_URL,
  DEFAULT_PAYMENT_PROVIDER,
  DEFAULT_PORT,
  DEFAULT_WOMPI_API_URL,
  NODE_ENVS,
} from '@/config/config.constants';
import { readDbSsl } from '@/config/db-ssl';
import { PaymentProvider } from '@/modules/payments/domain/enums/payment-provider.enum';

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

  const paymentProviderValue = raw('PAYMENT_PROVIDER') ?? DEFAULT_PAYMENT_PROVIDER;
  const paymentProvider = Object.values(PaymentProvider).find(
    (candidate) => candidate === paymentProviderValue,
  );
  if (paymentProvider === undefined) {
    problems.push(`PAYMENT_PROVIDER debe ser uno de: ${Object.values(PaymentProvider).join(', ')}`);
  }

  const config: AppConfig = {
    nodeEnv: nodeEnv ?? 'development',
    port: integer('PORT', DEFAULT_PORT),
    db: {
      host: text('DB_HOST', DEFAULT_DB_HOST),
      port: integer('DB_PORT', DEFAULT_DB_PORT),
      user: text('DB_USER'),
      password: text('DB_PASSWORD'),
      name: text('DB_NAME'),
      ssl: dbSsl.ssl,
      sslCaPath: dbSsl.sslCaPath,
    },
    paymentProvider: paymentProvider ?? DEFAULT_PAYMENT_PROVIDER,
    wompi: {
      apiUrl: text('WOMPI_API_URL', DEFAULT_WOMPI_API_URL),
      publicKey: text('WOMPI_PUBLIC_KEY'),
      privateKey: text('WOMPI_PRIVATE_KEY'),
      integritySecret: text('WOMPI_INTEGRITY_SECRET'),
      eventsSecret: text('WOMPI_EVENTS_SECRET'),
    },
    mediaBaseUrl: text('MEDIA_BASE_URL', DEFAULT_MEDIA_BASE_URL),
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
