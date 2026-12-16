import type { PaymentConfig } from '@/services/types/payment-config';

export function aPaymentConfig(overrides: Partial<PaymentConfig> = {}): PaymentConfig {
  return {
    provider: 'acquirer',
    displayName: 'Acquirer',
    client: {
      publicKey: 'pub_test_fake',
      apiUrl: 'https://pasarela.example.com/v1',
      encryptionKey: '-----BEGIN PUBLIC KEY-----\nfake\n-----END PUBLIC KEY-----',
    },
    ...overrides,
  };
}
