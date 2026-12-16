import { CheckoutHandle } from '@test/support/checkout-contract/checkout-handle';
import { NOW } from '@test/support/checkout-contract/checkout-seed';
import { MakeCheckout } from '@test/support/checkout-contract/make-checkout';
import { buildProduct } from '@test/support/product.factory';
import { ok } from '@/shared/utils/result';

export function describeCustomerRepositoryContract(name: string, makeCheckout: MakeCheckout): void {
  describe(`${name} contract`, () => {
    let handle: CheckoutHandle;

    beforeEach(async () => {
      handle = await makeCheckout([buildProduct()]);
    });

    afterEach(async () => {
      await handle.close();
    });

    it('upsert_customer_is_case_insensitive_and_keeps_the_first_name_and_phone', async () => {
      const result = await handle.unitOfWork.run(async (repos) => {
        const first = await repos.customers.upsert(
          { email: 'Laura@Correo.com', fullName: 'Laura Uno', phone: '3001111111' },
          NOW,
        );
        const second = await repos.customers.upsert(
          { email: 'laura@correo.com', fullName: 'Laura Dos', phone: '3002222222' },
          NOW,
        );
        return ok({ first, second });
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.second.id).toBe(result.value.first.id);
      expect(result.value.second.fullName).toBe('Laura Uno');
      expect(result.value.second.phone).toBe('3001111111');
    });
  });
}
