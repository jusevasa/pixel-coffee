import { vi } from 'vitest';
import { type ApiClient, ApiError } from '@/services/api';
import type { DeliveryOptions, Product, Quote, TransactionView } from '@/services/types';
import type { WompiClient } from '@/services/wompi';
import { createAppStore } from '@/store';
import type { StoreDeps } from '@/store/types';

export function aProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    slug: 'aurora',
    name: 'Aurora',
    description: 'Una obra',
    imageUrl: '/media/products/aurora.v1.webp',
    priceInCents: 9000000,
    editionSize: 10,
    stock: 5,
    ...overrides,
  };
}

export function deliveryOptions(): DeliveryOptions {
  return {
    baseFeeInCents: 500000,
    cities: [
      { code: 'BOG', name: 'Bogotá', deliveryFeeInCents: 1000000 },
      { code: 'MDE', name: 'Medellín', deliveryFeeInCents: 1200000 },
    ],
  };
}

export function aQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    productId: 'p1',
    quantity: 1,
    cityCode: 'BOG',
    cityName: 'Bogotá',
    unitPriceInCents: 9000000,
    subtotalInCents: 9000000,
    baseFeeInCents: 500000,
    deliveryFeeInCents: 1000000,
    totalInCents: 10500000,
    currency: 'COP',
    available: 5,
    ...overrides,
  };
}

export function aTransactionView(overrides: Partial<TransactionView> = {}): TransactionView {
  return {
    id: 't1',
    reference: 'PC-0001',
    status: 'PENDING',
    statusMessage: null,
    needsReview: false,
    product: {
      id: 'p1',
      slug: 'aurora',
      name: 'Aurora',
      imageUrl: '/media/products/aurora.v1.webp',
      stock: 4,
      editionSize: 10,
    },
    quantity: 1,
    amounts: {
      unitPriceInCents: 9000000,
      subtotalInCents: 9000000,
      baseFeeInCents: 500000,
      deliveryFeeInCents: 1000000,
      totalInCents: 10500000,
      currency: 'COP',
    },
    card: { brand: 'VISA', last4: '4242', installments: 1 },
    customer: { maskedEmail: 'a***@example.com', fullName: 'Ana Pérez' },
    delivery: {
      cityCode: 'BOG',
      cityName: 'Bogotá',
      addressLine: 'Calle 1 # 2-3',
      addressDetail: null,
      status: 'PENDING',
    },
    assignedCopies: [],
    gatewayTransactionId: null,
    reservationExpiresAt: '2026-12-14T12:15:00Z',
    createdAt: '2026-12-14T12:00:00Z',
    finalizedAt: null,
    ...overrides,
  };
}

export function anApiError(
  status: number,
  code: string,
  fields: Record<string, string> = {},
  message = 'Mensaje del servidor',
): ApiError {
  return new ApiError(status, code, message, fields);
}

export function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

export function throwingStorage(): Storage {
  const fail = () => {
    throw new Error('storage unavailable');
  };
  return {
    length: 0,
    clear: fail,
    getItem: fail,
    key: fail,
    removeItem: fail,
    setItem: fail,
  };
}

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

export function fakeWompi(overrides: Partial<WompiClient> = {}): WompiClient {
  return {
    tokenizeCard: vi.fn().mockResolvedValue({ token: 'tok_1', brand: 'VISA', lastFour: '4242' }),
    ...overrides,
  };
}

export function aStore(overrides: Partial<StoreDeps> = {}) {
  let counter = 0;
  const deps: StoreDeps = {
    api: fakeApi(),
    wompi: fakeWompi(),
    now: () => new Date('2026-12-14T12:00:00Z'),
    newId: () => `id-${++counter}`,
    storage: null,
    ...overrides,
  };
  return { store: createAppStore(deps), deps };
}
