import { BASE_FEE_IN_CENTS, CITIES } from '@/modules/checkout/domain/cities.constants';

describe('cities', () => {
  it('lists ten cities with Bogotá first', () => {
    expect(CITIES).toHaveLength(10);
    expect(CITIES[0]).toEqual({ code: 'BOG', name: 'Bogotá', deliveryFeeInCents: 800000 });
    expect(CITIES.slice(1).every((c) => c.deliveryFeeInCents === 1400000)).toBe(true);
    expect(BASE_FEE_IN_CENTS).toBe(300000);
  });
});
