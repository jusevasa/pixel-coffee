import {
  MAX_ITEMS,
  MAX_QUANTITY,
  RESERVATION_MINUTES,
} from '@/modules/checkout/domain/constants/checkout.constants';

describe('checkout constants', () => {
  it('allows up to five copies per order', () => {
    expect(MAX_QUANTITY).toBe(5);
  });

  it('allows up to ten different works per purchase', () => {
    expect(MAX_ITEMS).toBe(10);
  });

  it('holds a reservation for fifteen minutes', () => {
    expect(RESERVATION_MINUTES).toBe(15);
  });
});
