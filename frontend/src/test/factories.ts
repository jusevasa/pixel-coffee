import { vi } from 'vitest';
import type { ApiClient } from '@/services/api';
import type { DeliveryOptions, Product, Quote } from '@/services/types';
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
