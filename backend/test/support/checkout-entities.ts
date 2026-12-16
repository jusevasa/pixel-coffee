import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';
import { AssignedCopyEntity } from '@/modules/checkout/infrastructure/entities/assigned-copy.entity';
import { CustomerEntity } from '@/modules/checkout/infrastructure/entities/customer.entity';
import { DeliveryEntity } from '@/modules/checkout/infrastructure/entities/delivery.entity';
import { TransactionEntity } from '@/modules/checkout/infrastructure/entities/transaction.entity';
import { TransactionItemEntity } from '@/modules/checkout/infrastructure/entities/transaction-item.entity';

export const CHECKOUT_ENTITIES = [
  ProductEntity,
  CustomerEntity,
  TransactionEntity,
  TransactionItemEntity,
  DeliveryEntity,
  AssignedCopyEntity,
];
