import type { AppConfig } from '@/config/app-config';
import {
  DEFAULT_ACQUIRER_DISPLAY_NAME,
  DEFAULT_DB_HOST,
  DEFAULT_DB_PORT,
  DEFAULT_MEDIA_BASE_URL,
  DEFAULT_PAYMENT_PROVIDER,
  DEFAULT_PORT,
  MIN_SECRET_LENGTH,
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
  const secret = (name: string): string => {
    const value = text(name);
    if (value !== '' && value.length < MIN_SECRET_LENGTH) {
      problems.push(`${name} debe tener al menos ${MIN_SECRET_LENGTH} caracteres`);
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
    acquirer: {
      displayName: text('ACQUIRER_DISPLAY_NAME', DEFAULT_ACQUIRER_DISPLAY_NAME),
      apiUrl: text('ACQUIRER_API_URL'),
      publicKey: text('ACQUIRER_PUBLIC_KEY'),
      privateKey: text('ACQUIRER_PRIVATE_KEY'),
      integritySecret: text('ACQUIRER_INTEGRITY_SECRET'),
      eventsSecret: text('ACQUIRER_EVENTS_SECRET'),
    },
    orderTokenSecret: secret('ORDER_TOKEN_SECRET'),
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
