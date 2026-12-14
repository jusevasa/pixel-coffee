import { parseQuantity } from '@/modules/checkout/domain/parsers/order.parsers';

describe('order parsers', () => {
  it.each([0, 6, 1.5])('parseQuantity rejects %s', (raw) => {
    expect(parseQuantity(raw).ok).toBe(false);
  });

  it.each([1, 5])('parseQuantity accepts %s', (raw) => {
    expect(parseQuantity(raw)).toEqual({ ok: true, value: raw });
  });
});
