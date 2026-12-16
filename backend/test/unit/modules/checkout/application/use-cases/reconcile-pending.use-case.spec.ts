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
import { ReconcilePendingUseCase } from '@/modules/checkout/application/use-cases/reconcile-pending.use-case';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';
import { AppErrors } from '@/shared/errors/app-errors';
import { err, ok } from '@/shared/utils/result';

const REFERENCE = 'PC-000001-3F9A1C';

const approved: GatewayTransaction = {
  id: 'acquirer-1',
  reference: REFERENCE,
  status: GatewayStatus.Approved,
  statusMessage: null,
  amountInCents: totalFor(1),
  currency: 'COP',
};

describe('ReconcilePendingUseCase', () => {
  let db: InMemoryCheckoutDb;
  let unitOfWork: FakeUnitOfWork;
  let gateway: FakePaymentGateway;
  let clock: FixedClock;
  let useCase: ReconcilePendingUseCase;
  let transactionId: string;

  beforeEach(async () => {
    const product = buildProduct({ stock: 6, nextCopyNumber: 4, editionSize: 10 });
    db = new InMemoryCheckoutDb([product]);
    unitOfWork = new FakeUnitOfWork(db);
    const transactions = new FakeTransactionRepository(db);
    gateway = new FakePaymentGateway();
    clock = new FixedClock('2026-12-13T10:00:00.000Z');
    useCase = new ReconcilePendingUseCase(
      transactions,
      new FakePaymentGatewayRegistry([gateway]),
      new FinalizeTransactionUseCase(transactions, unitOfWork, clock),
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
      return ok(transaction.id);
    });
    if (!seeded.ok) throw new Error('seed failed');
    transactionId = seeded.value;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const statusOf = () => db.transactions.get(transactionId)?.status;

  it('reconcile resolves a pending transaction the gateway approved', async () => {
    gateway.lookups.set(REFERENCE, ok(approved));
    clock.advanceMinutes(5);
    const summary = await useCase.execute({ now: clock.now() });
    expect(summary).toEqual({ resolved: 1, expired: 0, skipped: 0 });
    expect(statusOf()).toBe('APPROVED');
    expect([...db.copies.values()]).toEqual([[4]]);
  });

  it('reconcile uses the gateway id when the transaction has one', async () => {
    await unitOfWork.run(async (repos) => {
      await repos.transactions.update(
        transactionId,
        [TransactionStatus.Pending],
        { gatewayTransactionId: 'acquirer-1' },
        clock.now(),
      );
      return ok(undefined);
    });
    gateway.lookups.set('acquirer-1', ok(approved));
    clock.advanceMinutes(5);
    const summary = await useCase.execute({ now: clock.now() });
    expect(summary.resolved).toBe(1);
    expect(statusOf()).toBe('APPROVED');
  });

  it('reconcile expires a reservation older than fifteen minutes with no gateway record', async () => {
    clock.advanceMinutes(16);
    const summary = await useCase.execute({ now: clock.now() });
    expect(summary).toEqual({ resolved: 0, expired: 1, skipped: 0 });
    expect(statusOf()).toBe('EXPIRED');
    expect(db.products.values().next().value?.stock).toBe(7);
  });

  it('reconcile expires a reservation the gateway still reports as pending', async () => {
    gateway.lookups.set(REFERENCE, ok({ ...approved, status: GatewayStatus.Pending }));
    clock.advanceMinutes(16);
    const summary = await useCase.execute({ now: clock.now() });
    expect(summary.expired).toBe(1);
    expect(statusOf()).toBe('EXPIRED');
  });

  it('reconcile keeps a fresh pending transaction untouched', async () => {
    gateway.lookups.set(REFERENCE, ok({ ...approved, status: GatewayStatus.Pending }));
    clock.advanceMinutes(5);
    const summary = await useCase.execute({ now: clock.now() });
    expect(summary).toEqual({ resolved: 0, expired: 0, skipped: 0 });
    expect(statusOf()).toBe('PENDING');
  });

  it('reconcile skips when the gateway is unavailable', async () => {
    gateway.lookups.set(REFERENCE, err(AppErrors.gatewayUnavailable()));
    clock.advanceMinutes(16);
    const summary = await useCase.execute({ now: clock.now() });
    expect(summary).toEqual({ resolved: 0, expired: 0, skipped: 1 });
    expect(statusOf()).toBe('PENDING');
  });

  it('reconcile ignores transactions younger than thirty seconds', async () => {
    gateway.lookups.set(REFERENCE, ok(approved));
    const summary = await useCase.execute({ now: new Date(clock.now().getTime() + 20_000) });
    expect(summary).toEqual({ resolved: 0, expired: 0, skipped: 0 });
    expect(statusOf()).toBe('PENDING');
  });

  it('reconcile counts a failing transaction as skipped and keeps going', async () => {
    gateway.lookups.set(REFERENCE, ok(approved));
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(gateway, 'findByReference').mockRejectedValueOnce(new Error('boom'));
    clock.advanceMinutes(5);
    const summary = await useCase.execute({ now: clock.now() });
    expect(summary).toEqual({ resolved: 0, expired: 0, skipped: 1 });
    expect(statusOf()).toBe('PENDING');
  });
});
