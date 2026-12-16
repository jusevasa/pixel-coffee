import { CheckoutHandle } from '@test/support/checkout-contract/checkout-handle';
import { NOW, seedTransaction } from '@test/support/checkout-contract/checkout-seed';
import { MakeCheckout } from '@test/support/checkout-contract/make-checkout';
import { buildProduct } from '@test/support/product.factory';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { DeliveryStatus } from '@/modules/checkout/domain/enums/delivery-status.enum';
import { ok } from '@/shared/utils/result';

export function describeDeliveryRepositoryContract(name: string, makeCheckout: MakeCheckout): void {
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

    it('setStatus stores the cancel reason', async () => {
      const created = await seedTransaction(handle.unitOfWork, product.id);
      await handle.unitOfWork.run(async (repos) => {
        await repos.deliveries.setStatus(
          created.id,
          DeliveryStatus.Cancelled,
          NOW,
          'OUT_OF_STOCK_AFTER_PAYMENT',
        );
        return ok(undefined);
      });
      const details = await handle.repos.transactions.findDetails(created.id);
      expect(details?.delivery).toMatchObject({
        status: 'CANCELLED',
        cancelReason: 'OUT_OF_STOCK_AFTER_PAYMENT',
      });
    });
  });
}
