import { PaymentProvider } from '@/modules/payments/domain/enums/payment-provider.enum';

export const NODE_ENVS = ['development', 'test', 'production'] as const;
export const DEFAULT_PAYMENT_PROVIDER: PaymentProvider = PaymentProvider.Acquirer;
export const DEFAULT_PORT = 3000;
export const DEFAULT_DB_HOST = 'localhost';
export const DEFAULT_DB_PORT = 5433;
export const DEFAULT_MEDIA_BASE_URL = '/media';
export const DEFAULT_ACQUIRER_DISPLAY_NAME = 'la pasarela de pago';
export const MIN_SECRET_LENGTH = 32;
