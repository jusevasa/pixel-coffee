import { OrderItem } from '@/modules/checkout/domain/interfaces/order-item.interface';
import { parseItems, parseQuantity } from '@/modules/checkout/domain/parsers/order.parsers';
import { err, ok } from '@/shared/utils/result';

function itemsOf(count: number): OrderItem[] {
  return Array.from({ length: count }, (_, index) => ({ productId: `p-${index}`, quantity: 1 }));
}

describe('order parsers', () => {
  it.each([0, 6, 1.5])('parseQuantity rejects %s', (raw) => {
    expect(parseQuantity(raw).ok).toBe(false);
  });

  it.each([1, 5])('parseQuantity accepts %s', (raw) => {
    expect(parseQuantity(raw)).toEqual({ ok: true, value: raw });
  });

  it.each([0, 11])('parseItems rejects %s items', (count) => {
    expect(parseItems(itemsOf(count))).toEqual(err('La compra debe tener de 1 a 10 obras'));
  });

  it('parseItems rejects a repeated productId', () => {
    const items = [...itemsOf(2), { productId: 'p-0', quantity: 2 }];
    expect(parseItems(items)).toEqual(err('Cada obra puede ir una sola vez'));
  });

  it.each([0, 6])('parseItems rejects a quantity of %s', (quantity) => {
    const items = [...itemsOf(1), { productId: 'p-9', quantity }];
    expect(parseItems(items)).toEqual(err('La cantidad debe ser de 1 a 5'));
  });

  it.each([1, 10])('parseItems accepts %s different works', (count) => {
    expect(parseItems(itemsOf(count))).toEqual(ok(itemsOf(count)));
  });

  it('parseItems lowercases the productId', () => {
    const items = [{ productId: '0B7F5A3E-6A1C-4C53-9A3F-2F4F3F0C9D11', quantity: 1 }];
    expect(parseItems(items)).toEqual(
      ok([{ productId: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11', quantity: 1 }]),
    );
  });

  it('parseItems sees the same id in another case as a repeated work', () => {
    const items = [
      { productId: 'abc', quantity: 1 },
      { productId: 'ABC', quantity: 1 },
    ];
    expect(parseItems(items)).toEqual(err('Cada obra puede ir una sola vez'));
  });

  it('parseItems keeps only productId and quantity', () => {
    const extra = { productId: 'p-1', quantity: 5, unitPriceInCents: 1 } as OrderItem;
    expect(parseItems([extra])).toEqual(ok([{ productId: 'p-1', quantity: 5 }]));
  });
});
