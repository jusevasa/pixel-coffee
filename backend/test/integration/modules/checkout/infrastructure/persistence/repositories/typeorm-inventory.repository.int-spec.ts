import { CheckoutHandle } from '@test/support/checkout-contract/checkout-handle';
import { readStock } from '@test/support/checkout-contract/checkout-seed';
import { describeInventoryRepositoryContract } from '@test/support/checkout-contract/inventory-repository.contract';
import { makeTypeOrmCheckout } from '@test/support/checkout-contract/make-typeorm-checkout';
import { buildProduct } from '@test/support/product.factory';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { ok } from '@/shared/utils/result';

describeInventoryRepositoryContract('TypeOrmInventoryRepository', makeTypeOrmCheckout);

describe('TypeOrmInventoryRepository concurrency', () => {
  let handle: CheckoutHandle;
  let product: ProductRecord;

  beforeEach(async () => {
    product = buildProduct({ stock: 1 });
    handle = await makeTypeOrmCheckout([product]);
  });

  afterEach(async () => {
    await handle.close();
  });

  it('two concurrent reservations for the last copy: exactly one wins', async () => {
    const reserve = () =>
      handle.unitOfWork.run(async (repos) => ok(await repos.inventory.reserveStock(product.id, 1)));
    const results = await Promise.all([reserve(), reserve()]);
    const values = results.map((r) => r.ok && r.value).sort();
    expect(values).toEqual([false, true]);
    expect(await readStock(handle.unitOfWork, product.id)).toBe(0);
  });
});
