import { Logger } from '@nestjs/common';
import { FakeTransactionRepository } from '@test/fakes/checkout/fake-transaction.repository';
import { FakeUnitOfWork } from '@test/fakes/checkout/fake-unit-of-work';
import { InMemoryCheckoutDb } from '@test/fakes/checkout/in-memory-checkout-db';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { FakePaymentGatewayRegistry } from '@test/fakes/fake-payment-gateway-registry';
import { FixedClock } from '@test/fakes/fixed-clock';
import { buildNewDelivery, buildNewTransaction, totalFor } from '@test/support/checkout.factory';
import { buildProduct } from '@test/support/product.factory';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/use-cases/finalize-transaction.use-case';
import { RefreshTransactionUseCase } from '@/modules/checkout/application/use-cases/refresh-transaction.use-case';
import { HmacOrderAccess } from '@/modules/checkout/infrastructure/access/hmac-order-access';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';
import { AppErrors } from '@/shared/errors/app-errors';
import { err, ok } from '@/shared/utils/result';

const REFERENCE = 'PC-000001-3F9A1C';
const MISSING_ID = '00000000-0000-4000-8000-000000000000';
const access = new HmacOrderAccess('order-token-secret-for-unit-tests-0001');

const approved: GatewayTransaction = {
  id: 'acquirer-1',
  reference: REFERENCE,
  status: GatewayStatus.Approved,
  statusMessage: null,
  amountInCents: totalFor(1),
  currency: 'COP',
};

describe('RefreshTransactionUseCase', () => {
  let gateway: FakePaymentGateway;
  let transactions: FakeTransactionRepository;
  let finalize: FinalizeTransactionUseCase;
  let useCase: RefreshTransactionUseCase;
  let transactionId: string;

  async function seed(gatewayTransactionId: string | null) {
    const product = buildProduct({ stock: 6, nextCopyNumber: 4, editionSize: 10 });
    const db = new InMemoryCheckoutDb([product]);
    transactions = new FakeTransactionRepository(db);
    const unitOfWork = new FakeUnitOfWork(db);
    gateway = new FakePaymentGateway();
    const clock = new FixedClock('2026-12-13T10:20:00.000Z');
    finalize = new FinalizeTransactionUseCase(transactions, unitOfWork, clock);
    useCase = new RefreshTransactionUseCase(
      transactions,
      new FakePaymentGatewayRegistry([gateway]),
      finalize,
      access,
    );
    const seeded = await unitOfWork.run(async (repos) => {
      const customer = await repos.customers.upsert(
        { email: 'laura@correo.com', fullName: 'Laura Gómez', phone: '3001234567' },
        clock.now(),
      );
      const transaction = buildNewTransaction(customer.id, product.id, {
        quantity: 1,
        reference: REFERENCE,
      });
      await repos.transactions.insert(transaction);
      await repos.deliveries.insert(buildNewDelivery(transaction.id), clock.now());
      if (gatewayTransactionId) {
        await repos.transactions.update(
          transaction.id,
          [TransactionStatus.Pending],
          { gatewayTransactionId },
          clock.now(),
        );
      }
      return ok(transaction.id);
    });
    if (!seeded.ok) throw new Error('seed failed');
    transactionId = seeded.value;
  }

  it('get syncs a pending transaction that the gateway already approved', async () => {
    await seed('acquirer-1');
    gateway.lookups.set('acquirer-1', ok(approved));
    const result = await useCase.execute({
      transactionId,
      accessToken: access.issue(transactionId),
    });
    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
    expect(result.ok && result.value.items[0].assignedCopies).toEqual([4]);
  });

  it('get falls back to reference when there is no gateway id', async () => {
    await seed(null);
    gateway.lookups.set(REFERENCE, ok(approved));
    const result = await useCase.execute({
      transactionId,
      accessToken: access.issue(transactionId),
    });
    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
    expect(result.ok && result.value.transaction.gatewayTransactionId).toBe('acquirer-1');
  });

  it('looks the transaction up with the gateway that charged it', async () => {
    await seed('acquirer-1');
    const active = new FakePaymentGateway('fake-a', 'Fake A');
    const charging = new FakePaymentGateway('acquirer', 'Acquirer');
    active.lookups.set('acquirer-1', ok({ ...approved, status: GatewayStatus.Declined }));
    charging.lookups.set('acquirer-1', ok(approved));
    const activeLookup = jest.spyOn(active, 'findById');
    const registry = new FakePaymentGatewayRegistry([active, charging], 'fake-a');
    const result = await new RefreshTransactionUseCase(
      transactions,
      registry,
      finalize,
      access,
    ).execute({ transactionId, accessToken: access.issue(transactionId) });
    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
    expect(result.ok && result.value.transaction.paymentProvider).toBe('acquirer');
    expect(activeLookup).not.toHaveBeenCalled();
  });

  it('get returns the current state when the gateway fails', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    await seed('acquirer-1');
    gateway.lookups.set('acquirer-1', err(AppErrors.gatewayUnavailable()));
    const result = await useCase.execute({
      transactionId,
      accessToken: access.issue(transactionId),
    });
    expect(result.ok && result.value.transaction.status).toBe('PENDING');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).not.toContain('laura@correo.com');
    warn.mockRestore();
  });

  it('get leaves a pending transaction alone while the gateway is still pending', async () => {
    await seed('acquirer-1');
    gateway.lookups.set('acquirer-1', ok({ ...approved, status: GatewayStatus.Pending }));
    const result = await useCase.execute({
      transactionId,
      accessToken: access.issue(transactionId),
    });
    expect(result.ok && result.value.transaction.status).toBe('PENDING');
  });

  it('get does not call the gateway for a transaction that is already final', async () => {
    await seed('acquirer-1');
    gateway.lookups.set('acquirer-1', ok(approved));
    await useCase.execute({ transactionId, accessToken: access.issue(transactionId) });
    gateway.lookups.set('acquirer-1', ok({ ...approved, status: GatewayStatus.Declined }));
    const result = await useCase.execute({
      transactionId,
      accessToken: access.issue(transactionId),
    });
    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
  });

  it('get returns NotFound for an unknown id', async () => {
    await seed(null);
    const result = await useCase.execute({
      transactionId: MISSING_ID,
      accessToken: access.issue(MISSING_ID),
    });
    expect(!result.ok && result.error.kind).toBe('NotFound');
  });

  it('answers NotFound without the access token of that transaction and never asks the gateway', async () => {
    await seed('acquirer-1');
    gateway.lookups.set('acquirer-1', ok(approved));
    const lookup = jest.spyOn(gateway, 'findById');

    const missing = await useCase.execute({ transactionId, accessToken: null });
    const foreign = await useCase.execute({ transactionId, accessToken: access.issue(MISSING_ID) });

    for (const result of [missing, foreign]) {
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.kind).toBe('NotFound');
    }
    expect(lookup).not.toHaveBeenCalled();
  });
});
