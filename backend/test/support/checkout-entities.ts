import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';
import { AssignedCopyOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/assigned-copy.orm-entity';
import { CustomerOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/customer.orm-entity';
import { DeliveryOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/delivery.orm-entity';
import { TransactionOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction.orm-entity';
import { TransactionItemOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction-item.orm-entity';

export const CHECKOUT_ENTITIES = [
  ProductEntity,
  CustomerOrmEntity,
  TransactionOrmEntity,
  TransactionItemOrmEntity,
  DeliveryOrmEntity,
  AssignedCopyOrmEntity,
];
