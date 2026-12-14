import { MakeCheckout } from '@test/support/checkout-contract/make-checkout';
import { appDataSource, ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import { AssignedCopyOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/assigned-copy.orm-entity';
import { CustomerOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/customer.orm-entity';
import { DeliveryOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/delivery.orm-entity';
import { TransactionOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction.orm-entity';
import { TypeOrmCustomerRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-customer.repository';
import { TypeOrmDeliveryRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-delivery.repository';
import { TypeOrmInventoryRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-inventory.repository';
import { TypeOrmTransactionRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-transaction.repository';
import { TypeOrmUnitOfWork } from '@/modules/checkout/infrastructure/persistence/typeorm-unit-of-work';

export const CHECKOUT_ENTITIES = [
  ProductOrmEntity,
  CustomerOrmEntity,
  TransactionOrmEntity,
  DeliveryOrmEntity,
  AssignedCopyOrmEntity,
];

export const makeTypeOrmCheckout: MakeCheckout = async (products) => {
  await resetTestDb();
  const owner = await ownerTestDataSource();
  for (const p of products) {
    await owner.query(
      `INSERT INTO products
         (id, slug, name, description, image_path, price_in_cents, edition_size, stock, next_copy_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        p.id,
        p.slug,
        p.name,
        p.description,
        p.imagePath,
        p.priceInCents,
        p.editionSize,
        p.stock,
        p.nextCopyNumber,
      ],
    );
  }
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
