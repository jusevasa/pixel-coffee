import type { Quote, QuoteItem } from '@/services/types/quote';

export function aQuoteItem(overrides: Partial<QuoteItem> = {}): QuoteItem {
  return {
    productId: 'p1',
    quantity: 1,
    unitPriceInCents: 9000000,
    subtotalInCents: 9000000,
    available: 5,
    ...overrides,
  };
}

export function aQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    items: [aQuoteItem()],
    cityCode: 'BOG',
    cityName: 'Bogotá',
    subtotalInCents: 9000000,
    baseFeeInCents: 500000,
    deliveryFeeInCents: 1000000,
    totalInCents: 10500000,
    currency: 'COP',
    ...overrides,
  };
}
