import type { Quote } from '@/services/types/quote';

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
