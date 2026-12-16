import { randomUUID } from 'node:crypto';
import { CheckoutHandle } from '@test/support/checkout-contract/checkout-handle';
import { readStock } from '@test/support/checkout-contract/checkout-seed';
import { MakeCheckout } from '@test/support/checkout-contract/make-checkout';
import { buildProduct } from '@test/support/product.factory';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { UnitOfWork } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { ok } from '@/shared/utils/result';

export function describeInventoryRepositoryContract(
  name: string,
  makeCheckout: MakeCheckout,
): void {
  describe(`${name} contract`, () => {
    let handle: CheckoutHandle;
    let product: ProductRecord;

    beforeEach(async () => {
      product = buildProduct();
      handle = await makeCheckout([product]);
    });

    afterEach(async () => {
      await handle.close();
    });

    const run: UnitOfWork['run'] = (work) => handle.unitOfWork.run(work);

    it('reserveStock succeeds while stock is enough and fails at zero', async () => {
      await handle.close();
      product = buildProduct({ stock: 1 });
      handle = await makeCheckout([product]);
      const first = await run(async (repos) =>
        ok(await repos.inventory.reserveStock(product.id, 1)),
      );
      const second = await run(async (repos) =>
        ok(await repos.inventory.reserveStock(product.id, 1)),
      );
      expect(first).toEqual(ok(true));
      expect(second).toEqual(ok(false));
      expect(await readStock(handle.unitOfWork, product.id)).toBe(0);
    });

    it('releaseStock, lockProducts and advanceNextCopyNumber update the product row', async () => {
      await run(async (repos) => {
        await repos.inventory.reserveStock(product.id, 3);
        await repos.inventory.releaseStock(product.id, 2);
        await repos.inventory.advanceNextCopyNumber(product.id, 2);
        return ok(undefined);
      });
      const result = await run(async (repos) =>
        ok(await repos.inventory.lockProducts([product.id])),
      );
      expect(result.ok && result.value).toEqual([
        expect.objectContaining({ id: product.id, stock: 2, nextCopyNumber: 3 }),
      ]);
      const missing = await run(async (repos) =>
        ok(await repos.inventory.lockProducts([randomUUID()])),
      );
      expect(missing).toEqual(ok([]));
    });

    it('lockProducts returns the locked rows in id order whatever the order asked', async () => {
      await handle.close();
      const [lowId, highId] = [randomUUID(), randomUUID()].sort();
      const low = buildProduct({ id: lowId, name: 'Zumo lunar' });
      const high = buildProduct({ id: highId, name: 'Avena cósmica' });
      handle = await makeCheckout([high, low]);
      const result = await run(async (repos) =>
        ok(await repos.inventory.lockProducts([high.id, randomUUID(), low.id])),
      );
      expect(result).toEqual(ok([low, high]));
    });
  });
}
