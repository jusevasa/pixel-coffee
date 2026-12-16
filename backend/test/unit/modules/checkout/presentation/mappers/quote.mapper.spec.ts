import { QuoteDto } from '@/modules/checkout/application/dtos/quote.dto';
import { QuoteMapper } from '@/modules/checkout/presentation/mappers/quote.mapper';
import { CityCode } from '@/shared/enums/city-code.enum';

describe('QuoteMapper', () => {
  const quote: QuoteDto = {
    items: [
      {
        productId: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11',
        quantity: 2,
        unitPriceInCents: 9000000,
        subtotalInCents: 18000000,
        available: 7,
      },
    ],
    city: { code: CityCode.Bog, name: 'Bogotá', deliveryFeeInCents: 800000 },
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

  it('maps every item with its own price and availability', () => {
    const two: QuoteDto = {
      ...quote,
      items: [
        ...quote.items,
        {
          productId: '1c8f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d22',
          quantity: 1,
          unitPriceInCents: 8500000,
          subtotalInCents: 8500000,
          available: 12,
        },
      ],
    };
    expect(new QuoteMapper().toResponse(two).items).toEqual([
      {
        productId: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11',
        quantity: 2,
        unitPriceInCents: 9000000,
        subtotalInCents: 18000000,
        available: 7,
      },
      {
        productId: '1c8f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d22',
        quantity: 1,
        unitPriceInCents: 8500000,
        subtotalInCents: 8500000,
        available: 12,
      },
    ]);
  });

  it('returns exactly the keys of the items contract', () => {
    expect(Object.keys(new QuoteMapper().toResponse(quote))).toEqual([
      'items',
      'cityCode',
      'cityName',
      'subtotalInCents',
      'baseFeeInCents',
      'deliveryFeeInCents',
      'totalInCents',
      'currency',
    ]);
  });
});
