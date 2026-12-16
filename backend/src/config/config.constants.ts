import { PaymentProvider } from '@/modules/payments/domain/enums/payment-provider.enum';

export const NODE_ENVS = ['development', 'test', 'production'] as const;
export const DEFAULT_PAYMENT_PROVIDER: PaymentProvider = PaymentProvider.Wompi;
export const DEFAULT_WOMPI_API_URL = 'https://api-sandbox.co.uat.wompi.dev/v1';
export const DEFAULT_PORT = 3000;
export const DEFAULT_DB_HOST = 'localhost';
export const DEFAULT_DB_PORT = 5433;
export const DEFAULT_MEDIA_BASE_URL = '/media';
