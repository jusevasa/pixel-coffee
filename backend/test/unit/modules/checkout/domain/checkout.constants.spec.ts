import { MAX_QUANTITY, RESERVATION_MINUTES } from '@/modules/checkout/domain/checkout.constants';

describe('checkout constants', () => {
  it('allows up to five copies per order', () => {
    expect(MAX_QUANTITY).toBe(5);
  });

  it('holds a reservation for fifteen minutes', () => {
    expect(RESERVATION_MINUTES).toBe(15);
  });
});
