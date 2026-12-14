import { Logger } from '@nestjs/common';
import { FakeCheckoutStore } from '@test/fakes/fake-checkout-store';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { FixedClock } from '@test/fakes/fixed-clock';
import { buildProduct } from '@test/support/product.factory';
import { buildNewDelivery, buildNewTransaction } from '@test/support/store-contract';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/finalize-transaction.use-case';
import { GetTransactionUseCase } from '@/modules/checkout/application/get-transaction.use-case';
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

describe('GetTransactionUseCase', () => {
  let store: FakeCheckoutStore;
  let gateway: FakePaymentGateway;
  let useCase: GetTransactionUseCase;
  let transactionId: string;

  async function seed(wompiTransactionId: string | null) {
    const product = buildProduct({ stock: 6, nextCopyNumber: 4, editionSize: 10 });
    store = new FakeCheckoutStore([product]);
    gateway = new FakePaymentGateway();
    const clock = new FixedClock('2026-12-13T10:20:00.000Z');
    useCase = new GetTransactionUseCase(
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
      if (wompiTransactionId) {
        await tx.updateTransaction(
          transaction.id,
          ['PENDING'],
          { wompiTransactionId },
          clock.now(),
        );
      }
      return ok(transaction.id);
    });
    if (!seeded.ok) throw new Error('seed failed');
    transactionId = seeded.value;
  }

  it('get syncs a pending transaction that the gateway already approved', async () => {
    await seed('wompi-1');
    gateway.lookups.set('wompi-1', ok(approved));
    const result = await useCase.execute(transactionId);
    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
    expect(result.ok && result.value.assignedCopies).toEqual([4]);
  });

  it('get falls back to reference when there is no gateway id', async () => {
    await seed(null);
    gateway.lookups.set(REFERENCE, ok(approved));
    const result = await useCase.execute(transactionId);
    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
    expect(result.ok && result.value.transaction.wompiTransactionId).toBe('wompi-1');
  });

  it('get returns the current state when the gateway fails', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    await seed('wompi-1');
    gateway.lookups.set('wompi-1', err(AppErrors.gatewayUnavailable()));
    const result = await useCase.execute(transactionId);
    expect(result.ok && result.value.transaction.status).toBe('PENDING');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).not.toContain('laura@correo.com');
    warn.mockRestore();
  });

  it('get leaves a pending transaction alone while the gateway is still pending', async () => {
    await seed('wompi-1');
    gateway.lookups.set('wompi-1', ok({ ...approved, status: 'PENDING' }));
    const result = await useCase.execute(transactionId);
    expect(result.ok && result.value.transaction.status).toBe('PENDING');
  });

  it('get does not call the gateway for a transaction that is already final', async () => {
    await seed('wompi-1');
    gateway.lookups.set('wompi-1', ok(approved));
    await useCase.execute(transactionId);
    gateway.lookups.set('wompi-1', ok({ ...approved, status: 'DECLINED' }));
    const result = await useCase.execute(transactionId);
    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
  });

  it('get returns NotFound for an unknown id', async () => {
    await seed(null);
    const result = await useCase.execute('00000000-0000-4000-8000-000000000000');
    expect(!result.ok && result.error.kind).toBe('NotFound');
  });
});
