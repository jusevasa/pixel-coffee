import { FakeTransactionRepository } from '@test/fakes/checkout/fake-transaction.repository';
import { FakeUnitOfWork } from '@test/fakes/checkout/fake-unit-of-work';
import { InMemoryCheckoutDb } from '@test/fakes/checkout/in-memory-checkout-db';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { FakePaymentGatewayRegistry } from '@test/fakes/fake-payment-gateway-registry';
import { FixedClock } from '@test/fakes/fixed-clock';
import { buildNewDelivery, buildNewTransaction, totalFor } from '@test/support/checkout.factory';
import { buildProduct } from '@test/support/product.factory';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/use-cases/finalize-transaction.use-case';
import { HandlePaymentEventUseCase } from '@/modules/checkout/application/use-cases/handle-payment-event.use-case';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';
import { PaymentEvent } from '@/modules/payments/domain/interfaces/payment-event.interface';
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

const event: PaymentEvent = {
  reference: REFERENCE,
  gatewayTransactionId: 'acquirer-1',
  status: GatewayStatus.Approved,
  statusMessage: null,
};

describe('HandlePaymentEventUseCase', () => {
  let db: InMemoryCheckoutDb;
  let unitOfWork: FakeUnitOfWork;
  let gateway: FakePaymentGateway;
  let transactions: FakeTransactionRepository;
  let finalize: FinalizeTransactionUseCase;
  let useCase: HandlePaymentEventUseCase;
  let transactionId: string;

  beforeEach(async () => {
    const product = buildProduct({ stock: 6, nextCopyNumber: 4, editionSize: 10 });
    db = new InMemoryCheckoutDb([product]);
    unitOfWork = new FakeUnitOfWork(db);
    transactions = new FakeTransactionRepository(db);
    gateway = new FakePaymentGateway();
    const clock = new FixedClock('2026-12-13T10:00:00.000Z');
    finalize = new FinalizeTransactionUseCase(transactions, unitOfWork, clock);
    useCase = new HandlePaymentEventUseCase(
      transactions,
      new FakePaymentGatewayRegistry([gateway]),
      finalize,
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

  const statusOf = () => db.transactions.get(transactionId)?.status;

  it('payment event finalizes by reference', async () => {
    gateway.lookups.set('acquirer-1', ok(approved));
    const result = await useCase.execute({ event });
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('APPROVED');
    expect([...db.copies.values()]).toEqual([[4]]);
  });

  it('payment event returns GatewayUnavailable and changes nothing when the gateway fails', async () => {
    gateway.lookups.set('acquirer-1', err(AppErrors.gatewayUnavailable()));
    const result = await useCase.execute({ event });
    expect(!result.ok && result.error.kind).toBe('GatewayUnavailable');
    expect(statusOf()).toBe('PENDING');
  });

  it('payment event trusts the gateway over the status in the event body', async () => {
    gateway.lookups.set('acquirer-1', ok({ ...approved, status: GatewayStatus.Declined }));
    const result = await useCase.execute({ event: { ...event, status: GatewayStatus.Approved } });
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('DECLINED');
    expect(db.copies.size).toBe(0);
  });

  it('payment event for a reference unknown locally returns ok and changes nothing', async () => {
    gateway.lookups.set('acquirer-1', ok({ ...approved, reference: 'OTHER-1' }));
    const lookup = jest.spyOn(gateway, 'findById');
    const result = await useCase.execute({ event: { ...event, reference: 'OTHER-1' } });
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('PENDING');
    expect(lookup).not.toHaveBeenCalled();
  });

  it('payment event ignores a gateway record that belongs to another reference', async () => {
    gateway.lookups.set('acquirer-1', ok({ ...approved, reference: 'OTHER-1' }));
    const result = await useCase.execute({ event });
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('PENDING');
  });

  it('payment event asks the gateway that charged the transaction', async () => {
    const active = new FakePaymentGateway('fake-a', 'Fake A');
    gateway.lookups.set('acquirer-1', ok(approved));
    const activeLookup = jest.spyOn(active, 'findById');
    const registry = new FakePaymentGatewayRegistry([active, gateway], 'fake-a');
    const result = await new HandlePaymentEventUseCase(transactions, registry, finalize).execute({
      event,
    });
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('APPROVED');
    expect(activeLookup).not.toHaveBeenCalled();
  });

  it('payment event returns GatewayUnavailable when the charging gateway is not registered', async () => {
    const registry = new FakePaymentGatewayRegistry([new FakePaymentGateway('fake-a', 'Fake A')]);
    const result = await new HandlePaymentEventUseCase(transactions, registry, finalize).execute({
      event,
    });
    expect(!result.ok && result.error.kind).toBe('GatewayUnavailable');
    expect(statusOf()).toBe('PENDING');
  });

  it('payment event is ok when the gateway has no such transaction', async () => {
    const result = await useCase.execute({ event });
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('PENDING');
  });

  it('payment event is ok and changes nothing while the gateway is pending', async () => {
    gateway.lookups.set('acquirer-1', ok({ ...approved, status: GatewayStatus.Pending }));
    const result = await useCase.execute({ event });
    expect(result.ok).toBe(true);
    expect(statusOf()).toBe('PENDING');
  });
});
