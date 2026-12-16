import { parseCity } from '@/modules/checkout/domain/parsers/delivery.parsers';
import { priceItems } from '@/modules/checkout/domain/services/pricing';

function medellin() {
  const city = parseCity('MDE');
  if (!city.ok) throw new Error('city');
  return city.value;
}

describe('priceItems', () => {
  it('prices 2 copies of one work to Medellín', () => {
    expect(
      priceItems({
        items: [{ productId: 'tinto', quantity: 2, unitPriceInCents: 9000000 }],
        city: medellin(),
      }),
    ).toEqual({
      items: [
        { productId: 'tinto', quantity: 2, unitPriceInCents: 9000000, subtotalInCents: 18000000 },
      ],
      amounts: {
        subtotalInCents: 18000000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 1400000,
        totalInCents: 19700000,
      },
    });
  });

  it('sums the subtotals of two works and charges base fee and delivery once', () => {
    const priced = priceItems({
      items: [
        { productId: 'tinto', quantity: 2, unitPriceInCents: 9000000 },
        { productId: 'grano', quantity: 1, unitPriceInCents: 7500000 },
      ],
      city: medellin(),
    });

    expect(priced.items.map((item) => item.subtotalInCents)).toEqual([18000000, 7500000]);
    expect(priced.amounts).toEqual({
      subtotalInCents: 25500000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1400000,
      totalInCents: 27200000,
    });
  });
});
