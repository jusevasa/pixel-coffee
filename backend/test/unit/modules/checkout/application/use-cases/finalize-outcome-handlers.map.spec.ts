import { makeFakeCheckout } from '@test/fakes/checkout/make-fake-checkout';
import { buildNewDelivery, buildNewTransaction } from '@test/support/checkout.factory';
import { buildProduct } from '@test/support/product.factory';
import { Outcome } from '@/modules/checkout/application/ports/in/finalize-outcome.types';
import {
  applyOutcome,
  FINALIZE_OUTCOME_HANDLERS,
} from '@/modules/checkout/application/use-cases/finalize-outcome-handlers.map';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';

const NOW = new Date('2026-12-13T10:20:00.000Z');

async function seedAndApply(outcome: Outcome) {
  const product = buildProduct({ stock: 6, nextCopyNumber: 4, editionSize: 10 });
  const checkout = await makeFakeCheckout([product]);
  const transactionId = await seed(checkout, product.id);
  const result = await checkout.unitOfWork.run(async (repos) => {
    const current = await repos.transactions.lock(transactionId);
    if (!current) throw new Error('missing transaction');
    return applyOutcome({ repos, current, now: NOW }, outcome);
  });
  const details = await checkout.repos.transactions.findDetails(transactionId);
  return { result, details };
}

async function seed(
  checkout: Awaited<ReturnType<typeof makeFakeCheckout>>,
  productId: string,
): Promise<string> {
  const seeded = await checkout.unitOfWork.run(async (repos) => {
    const customer = await repos.customers.upsert(
      { email: 'laura@correo.com', fullName: 'Laura Gómez', phone: '3001234567' },
      NOW,
    );
    const transaction = buildNewTransaction(customer.id, productId, { quantity: 1 });
    await repos.transactions.insert(transaction);
    await repos.deliveries.insert(buildNewDelivery(transaction.id), NOW);
    return { ok: true as const, value: transaction.id };
  });
  if (!seeded.ok) throw new Error('seed failed');
  return seeded.value;
}

describe('FINALIZE_OUTCOME_HANDLERS', () => {
  it('has a handler for every outcome kind', () => {
    expect(Object.keys(FINALIZE_OUTCOME_HANDLERS).sort()).toEqual([
      'expire',
      'gateway',
      'rejected',
    ]);
  });
});

describe('applyOutcome routes each outcome kind to its handler', () => {
  it('rejected leaves the transaction in ERROR', async () => {
    const { result, details } = await seedAndApply({ kind: 'rejected' });

    expect(result.ok).toBe(true);
    expect(details?.transaction.status).toBe('ERROR');
  });

  it('expire leaves the transaction in EXPIRED', async () => {
    const { result, details } = await seedAndApply({ kind: 'expire' });

    expect(result.ok).toBe(true);
    expect(details?.transaction.status).toBe('EXPIRED');
  });

  it('gateway APPROVED assigns copies', async () => {
    const { result, details } = await seedAndApply({
      kind: 'gateway',
      result: {
        id: 'wompi-1',
        reference: 'PXL-1',
        status: GatewayStatus.Approved,
        statusMessage: null,
      },
    });

    expect(result.ok).toBe(true);
    expect(details?.transaction.status).toBe('APPROVED');
    expect(details?.delivery.status).toBe('ASSIGNED');
  });
});
