import { parseCity } from '@/modules/checkout/domain/parsers/delivery.parsers';
import { priceOrder } from '@/modules/checkout/domain/pricing';

describe('priceOrder', () => {
  it('prices 2 copies to Medellín', () => {
    const city = parseCity('MDE');
    if (!city.ok) throw new Error('city');
    expect(priceOrder({ unitPriceInCents: 9000000, quantity: 2, city: city.value })).toEqual({
      unitPriceInCents: 9000000,
      subtotalInCents: 18000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1400000,
      totalInCents: 19700000,
    });
  });
});
