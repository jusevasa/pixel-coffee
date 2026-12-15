import { CreateTransactionInput } from '@/modules/checkout/application/ports/in/create-transaction.input';
import { fingerprint } from '@/modules/checkout/application/services/request-fingerprint';

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl';

function validInput(): CreateTransactionInput {
  return {
    items: [
      { productId: 'id-tinto-espacial', quantity: 1 },
      { productId: 'id-moka-cohete', quantity: 2 },
    ],
    customer: { email: 'laura@correo.com', fullName: 'Laura Gómez', phone: '300 123 4567' },
    delivery: { cityCode: 'BOG', addressLine: 'Calle 45 # 12-30' },
    payment: {
      cardToken: 'tok_stagtest_abc12345',
      installments: 1,
      brand: 'VISA',
      last4: '4242',
      acceptanceToken: JWT,
      personalAuthToken: JWT,
    },
  };
}

describe('fingerprint', () => {
  it('fingerprint ignores key order', () => {
    const a = validInput();
    const b = JSON.parse(JSON.stringify(a)) as CreateTransactionInput;
    const reordered: CreateTransactionInput = {
      payment: b.payment,
      delivery: b.delivery,
      customer: b.customer,
      items: b.items.map((item) => ({ quantity: item.quantity, productId: item.productId })),
    };
    expect(fingerprint(reordered)).toBe(fingerprint(a));
  });

  it('fingerprint is equal for the same items in a different order', () => {
    const a = validInput();
    const reversed: CreateTransactionInput = { ...a, items: [...a.items].reverse() };
    expect(fingerprint(reversed)).toBe(fingerprint(a));
  });

  it('fingerprint changes when an item quantity changes', () => {
    const a = validInput();
    const changed: CreateTransactionInput = {
      ...a,
      items: [a.items[0], { ...a.items[1], quantity: 3 }],
    };
    expect(fingerprint(changed)).not.toBe(fingerprint(a));
  });

  it('fingerprint ignores the consent tokens', () => {
    const a = validInput();
    const fresh: CreateTransactionInput = {
      ...a,
      payment: { ...a.payment, acceptanceToken: 'fresh', personalAuthToken: 'fresh' },
    };
    expect(fingerprint(fresh)).toBe(fingerprint(a));
  });
});
