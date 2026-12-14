import { CreateTransactionInput } from '@/modules/checkout/application/ports/in/create-transaction.input';
import { fingerprint } from '@/modules/checkout/application/services/request-fingerprint';

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl';

function validInput(): CreateTransactionInput {
  return {
    productId: 'id-tinto-espacial',
    quantity: 1,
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
      quantity: b.quantity,
      productId: b.productId,
    };
    expect(fingerprint(reordered)).toBe(fingerprint(a));
  });
});
