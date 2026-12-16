import { describeCustomerRepositoryContract } from '@test/support/checkout-contract/customer-repository.contract';
import { describeDeliveryRepositoryContract } from '@test/support/checkout-contract/delivery-repository.contract';
import { describeInventoryRepositoryContract } from '@test/support/checkout-contract/inventory-repository.contract';
import { describeTransactionRepositoryContract } from '@test/support/checkout-contract/transaction-repository.contract';
import { describeUnitOfWorkContract } from '@test/support/checkout-contract/unit-of-work.contract';
import { buildProduct } from '@test/support/product.factory';
import { AppErrors } from '@/shared/errors/app-errors';
import { err, ok } from '@/shared/utils/result';
import { FakeUnitOfWork } from './fake-unit-of-work';
import { InMemoryCheckoutDb } from './in-memory-checkout-db';
import { makeFakeCheckout } from './make-fake-checkout';

describeTransactionRepositoryContract('FakeTransactionRepository', makeFakeCheckout);
describeCustomerRepositoryContract('FakeCustomerRepository', makeFakeCheckout);
describeDeliveryRepositoryContract('FakeDeliveryRepository', makeFakeCheckout);
describeInventoryRepositoryContract('FakeInventoryRepository', makeFakeCheckout);
describeUnitOfWorkContract('FakeUnitOfWork', makeFakeCheckout);

describe('FakeUnitOfWork isolation', () => {
  it('rollback restores state in place so earlier Map references stay valid', async () => {
    const product = buildProduct({ stock: 3 });
    const db = new InMemoryCheckoutDb([product]);
    const unitOfWork = new FakeUnitOfWork(db);
    const productsRef = db.products;
    const transactionsRef = db.transactions;
    await unitOfWork.run(async (repos) => {
      await repos.inventory.reserveStock(product.id, 2);
      return err(AppErrors.outOfStock([]));
    });
    expect(db.products).toBe(productsRef);
    expect(db.transactions).toBe(transactionsRef);
    expect(productsRef.get(product.id)?.stock).toBe(3);
  });

  it('overlapping transactions do not undo each other when one fails', async () => {
    const product = buildProduct({ stock: 5 });
    const db = new InMemoryCheckoutDb([product]);
    const unitOfWork = new FakeUnitOfWork(db);
    const failing = unitOfWork.run(async (repos) => {
      await repos.inventory.reserveStock(product.id, 1);
      await new Promise((resolve) => setTimeout(resolve, 20));
      return err(AppErrors.outOfStock([]));
    });
    const committing = unitOfWork.run(async (repos) => {
      await repos.inventory.reserveStock(product.id, 2);
      return ok(undefined);
    });
    const [first, second] = await Promise.all([failing, committing]);
    expect(first.ok).toBe(false);
    expect(second.ok).toBe(true);
    expect(db.products.get(product.id)?.stock).toBe(3);
  });
});
