import { Quote } from '@/modules/checkout/application/ports/in/quote';
import { QuoteMapper } from '@/modules/checkout/presentation/mappers/quote.mapper';

describe('QuoteMapper', () => {
  const quote: Quote = {
    items: [
      {
        productId: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11',
        quantity: 2,
        unitPriceInCents: 9000000,
        subtotalInCents: 18000000,
        available: 7,
      },
    ],
    city: { code: 'BOG', name: 'Bogotá', deliveryFeeInCents: 800000 },
    subtotalInCents: 18000000,
    baseFeeInCents: 300000,
    deliveryFeeInCents: 800000,
    totalInCents: 19100000,
    currency: 'COP',
  };

  it('flattens the city into code and name', () => {
    const dto = new QuoteMapper().toResponse(quote);
    expect(dto.cityCode).toBe('BOG');
    expect(dto.cityName).toBe('Bogotá');
    expect(dto).not.toHaveProperty('city');
  });

  it('reads the first item into the single-work fields', () => {
    expect(new QuoteMapper().toResponse(quote)).toMatchObject({
      productId: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11',
      quantity: 2,
      unitPriceInCents: 9000000,
      available: 7,
    });
  });

  it('returns exactly the keys the API returned before the refactor', () => {
    expect(Object.keys(new QuoteMapper().toResponse(quote))).toEqual([
      'productId',
      'quantity',
      'cityCode',
      'cityName',
      'unitPriceInCents',
      'subtotalInCents',
      'baseFeeInCents',
      'deliveryFeeInCents',
      'totalInCents',
      'currency',
      'available',
    ]);
  });
});
