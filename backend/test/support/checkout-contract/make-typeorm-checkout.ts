import { MakeCheckout } from '@test/support/checkout-contract/make-checkout';
import { CHECKOUT_ENTITIES } from '@test/support/checkout-entities';
import { insertProducts } from '@test/support/insert-products';
import { appDataSource, ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import { TypeOrmCustomerRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-customer.repository';
import { TypeOrmDeliveryRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-delivery.repository';
import { TypeOrmInventoryRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-inventory.repository';
import { TypeOrmTransactionRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-transaction.repository';
import { TypeOrmUnitOfWork } from '@/modules/checkout/infrastructure/persistence/typeorm-unit-of-work';

export const makeTypeOrmCheckout: MakeCheckout = async (products) => {
  await resetTestDb();
  const owner = await ownerTestDataSource();
  await insertProducts(owner.manager, products);
  await owner.destroy();
  const ds = await appDataSource(CHECKOUT_ENTITIES);
  return {
    repos: {
      transactions: new TypeOrmTransactionRepository(ds.manager),
      customers: new TypeOrmCustomerRepository(ds.manager),
      deliveries: new TypeOrmDeliveryRepository(ds.manager),
      inventory: new TypeOrmInventoryRepository(ds.manager),
    },
    unitOfWork: new TypeOrmUnitOfWork(ds),
    close: () => ds.destroy(),
  };
};
