import { randomUUID } from 'node:crypto';
import {
  buildNewDelivery,
  buildNewTransaction,
  NewTransactionOverrides,
} from '@test/support/checkout.factory';
import { UnitOfWork } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { NewTransaction } from '@/modules/checkout/domain/interfaces/new-transaction.interface';
import { ok } from '@/shared/utils/result';

export const NOW = new Date('2026-12-13T10:00:00.000Z');

export async function seedTransaction(
  unitOfWork: UnitOfWork,
  productId: string,
  overrides: NewTransactionOverrides = {},
): Promise<NewTransaction> {
  let created!: NewTransaction;
  const result = await unitOfWork.run(async (repos) => {
    const customer = await repos.customers.upsert(
      {
        email: `c-${randomUUID().slice(0, 8)}@correo.com`,
        fullName: 'Laura Gómez',
        phone: '3001234567',
      },
      NOW,
    );
    created = buildNewTransaction(customer.id, productId, overrides);
    await repos.transactions.insert(created);
    await repos.deliveries.insert(buildNewDelivery(created.id), NOW);
    return ok(undefined);
  });
  expect(result.ok).toBe(true);
  return created;
}

export async function readStock(unitOfWork: UnitOfWork, productId: string): Promise<number> {
  const result = await unitOfWork.run(async (repos) => {
    const [product] = await repos.inventory.lockProducts([productId]);
    return ok(product?.stock ?? -1);
  });
  if (!result.ok) throw new Error('readStock failed');
  return result.value;
}
