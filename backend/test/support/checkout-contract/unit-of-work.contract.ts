import { buildNewTransaction } from '@test/support/checkout.factory';
import { CheckoutHandle } from '@test/support/checkout-contract/checkout-handle';
import { NOW, readStock, seedTransaction } from '@test/support/checkout-contract/checkout-seed';
import { MakeCheckout } from '@test/support/checkout-contract/make-checkout';
import { buildProduct } from '@test/support/product.factory';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { UnitOfWork } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { AppErrors } from '@/shared/errors/app-errors';
import { err, ok } from '@/shared/utils/result';

export function describeUnitOfWorkContract(name: string, makeCheckout: MakeCheckout): void {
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

    it('an ok result commits everything done inside', async () => {
      const result = await run(async (repos) => {
        await repos.inventory.reserveStock(product.id, 1);
        return ok('committed');
      });
      expect(result).toEqual(ok('committed'));
      expect(await readStock(handle.unitOfWork, product.id)).toBe(2);
    });

    it('a returned err rolls back everything done inside', async () => {
      const result = await run(async (repos) => {
        await repos.inventory.reserveStock(product.id, 1);
        return err(AppErrors.outOfStock([]));
      });
      expect(result).toEqual(err(AppErrors.outOfStock([])));
      expect(await readStock(handle.unitOfWork, product.id)).toBe(3);
    });

    it('a thrown exception is rethrown and rolls back', async () => {
      await expect(
        run(async (repos) => {
          await repos.inventory.reserveStock(product.id, 1);
          throw new Error('boom');
        }),
      ).rejects.toThrow('boom');
      expect(await readStock(handle.unitOfWork, product.id)).toBe(3);
    });

    it('duplicate idempotency key returns Conflict DUPLICATE_IDEMPOTENCY_KEY', async () => {
      const created = await seedTransaction(handle.unitOfWork, product.id);
      const result = await run(async (repos) => {
        const customer = await repos.customers.upsert(
          { email: 'otro@correo.com', fullName: 'Otro Nombre', phone: '3001234567' },
          NOW,
        );
        await repos.transactions.insert(
          buildNewTransaction(customer.id, product.id, { idempotencyKey: created.idempotencyKey }),
        );
        return ok(undefined);
      });
      expect(result).toEqual(err(AppErrors.conflict('DUPLICATE_IDEMPOTENCY_KEY')));
    });
  });
}
