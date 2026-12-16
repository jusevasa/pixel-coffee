import type { PaymentProvider } from '@/modules/payments/domain/enums/payment-provider.enum';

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
  paymentProvider: PaymentProvider;
  acquirer: {
    displayName: string;
    apiUrl: string;
    publicKey: string;
    privateKey: string;
    integritySecret: string;
    eventsSecret: string;
  };
  orderTokenSecret: string;
  mediaBaseUrl: string;
  serveMedia: boolean;
  originVerifySecret: string | null;
  trustProxy: boolean;
  reconciliationEnabled: boolean;
}

export const APP_CONFIG = Symbol('APP_CONFIG');
