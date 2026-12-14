import { deliveryOptions } from '@tests/support/factories/delivery-options.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aQuote } from '@tests/support/factories/quote.factory';
import { vi } from 'vitest';
import type { ApiClient } from '@/services/api/api-client.interface';

export function fakeApi(overrides: Partial<ApiClient> = {}): ApiClient {
  return {
    listProducts: vi.fn().mockResolvedValue([aProduct()]),
    getProduct: vi.fn().mockResolvedValue(aProduct()),
    getDeliveryOptions: vi.fn().mockResolvedValue(deliveryOptions()),
    getAcceptanceTokens: vi.fn().mockResolvedValue({
      acceptanceToken: 'acc',
      acceptancePermalink: 'https://example.com/acc',
      personalAuthToken: 'per',
      personalAuthPermalink: 'https://example.com/per',
    }),
    getPaymentConfig: vi.fn().mockResolvedValue({
      provider: 'wompi',
      displayName: 'Wompi',
      client: {
        publicKey: 'pub_test_fake',
        apiUrl: 'https://pasarela.example.com/v1',
        encryptionKey: '-----BEGIN PUBLIC KEY-----\nfake\n-----END PUBLIC KEY-----',
      },
    }),
    quote: vi.fn().mockResolvedValue(aQuote()),
    createTransaction: vi.fn(),
    getTransaction: vi.fn(),
    ...overrides,
  };
}
