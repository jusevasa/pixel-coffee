import { FakeCheckoutStore } from '@test/fakes/fake-checkout-store';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { FixedClock } from '@test/fakes/fixed-clock';
import { buildProduct } from '@test/support/product.factory';
import { buildNewDelivery, buildNewTransaction } from '@test/support/store-contract';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/finalize-transaction.use-case';
import { HandlePaymentEventUseCase } from '@/modules/checkout/application/handle-payment-event.use-case';
import { PaymentEvent } from '@/modules/payments/application/payment-event-verifier.port';
import { GatewayTransaction } from '@/modules/payments/application/payment-gateway.port';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';

const REFERENCE = 'PC-000001-3F9A1C';

const approved: GatewayTransaction = {
  id: 'wompi-1',
  reference: REFERENCE,
  status: 'APPROVED',
  statusMessage: null,
};

const event: PaymentEvent = {
  reference: REFERENCE,
  wompiTransactionId: 'wompi-1',
  status: 'APPROVED',
  statusMessage: null,
};

describe('HandlePaymentEventUseCase', () => {
  let store: FakeCheckoutStore;
  let gateway: FakePaymentGateway;
  let useCase: HandlePaymentEventUseCase;
  let transactionId: string;

  beforeEach(async () => {
    const product = buildProduct({ stock: 6, nextCopyNumber: 4, editionSize: 10 });
    store = new FakeCheckoutStore([product]);
    gateway = new FakePaymentGateway();
    const clock = new FixedClock('2026-12-13T10:00:00.000Z');
    useCase = new HandlePaymentEventUseCase(
      store,
      gateway,
      new FinalizeTransactionUseCase(store, clock),
    );
    const seeded = await store.inTransaction(async (tx) => {
      const customer = await tx.upsertCustomer(
        { email: 'laura@correo.com', fullName: 'Laura Gómez', phone: '3001234567' },
        clock.now(),
      );
      const transaction = buildNewTransaction(customer.id, product.id, {
        quantity: 1,
        reference: REFERENCE,
      });
      await tx.insertTransaction(transaction);
      await tx.insertDelivery(buildNewDelivery(transaction.id), clock.now());
      return ok(transaction.id);
    });
    if (!seeded.ok) throw new Error('seed failed');
    transactionId = seeded.value;
  });

  const statusOf = () => store.transactions.get(transactionId)?.status;

  it('payment event finalizes by reference', async () => {
    gateway.lookups.set('wompi-1', ok(approved));
    const result = await useCase.execute(event);
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('APPROVED');
    expect(store.copies.get(transactionId)).toEqual([4]);
  });

  it('payment event returns GatewayUnavailable and changes nothing when the gateway fails', async () => {
    gateway.lookups.set('wompi-1', err(AppErrors.gatewayUnavailable()));
    const result = await useCase.execute(event);
    expect(!result.ok && result.error.kind).toBe('GatewayUnavailable');
    expect(statusOf()).toBe('PENDING');
  });

  it('payment event trusts the gateway over the status in the event body', async () => {
    gateway.lookups.set('wompi-1', ok({ ...approved, status: 'DECLINED' }));
    const result = await useCase.execute({ ...event, status: 'APPROVED' });
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('DECLINED');
    expect(store.copies.get(transactionId)).toBeUndefined();
  });

  it('payment event for a reference unknown locally returns ok and changes nothing', async () => {
    gateway.lookups.set('wompi-1', ok({ ...approved, reference: 'OTHER-1' }));
    const result = await useCase.execute(event);
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('PENDING');
  });

  it('payment event is ok when the gateway has no such transaction', async () => {
    const result = await useCase.execute(event);
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('PENDING');
  });

  it('payment event is ok and changes nothing while the gateway is pending', async () => {
    gateway.lookups.set('wompi-1', ok({ ...approved, status: 'PENDING' }));
    const result = await useCase.execute(event);
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('PENDING');
  });
});
