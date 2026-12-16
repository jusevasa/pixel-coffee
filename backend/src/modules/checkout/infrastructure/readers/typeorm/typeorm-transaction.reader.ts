import { EntityManager, In } from 'typeorm';
import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';
import { toProductRecord } from '@/modules/catalog/infrastructure/mappers/product-record.mapper';
import { TransactionReader } from '@/modules/checkout/application/ports/out/readers/transaction.reader.port';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { TransactionItemRecord } from '@/modules/checkout/domain/interfaces/transaction-item.interface';
import { TransactionItemDetails } from '@/modules/checkout/domain/interfaces/transaction-item-details.interface';
import { AssignedCopyEntity } from '@/modules/checkout/infrastructure/entities/assigned-copy.entity';
import { CustomerEntity } from '@/modules/checkout/infrastructure/entities/customer.entity';
import { DeliveryEntity } from '@/modules/checkout/infrastructure/entities/delivery.entity';
import { TransactionEntity } from '@/modules/checkout/infrastructure/entities/transaction.entity';
import { TransactionItemEntity } from '@/modules/checkout/infrastructure/entities/transaction-item.entity';
import { toCustomerRecord } from '@/modules/checkout/infrastructure/mappers/customer-record.mapper';
import { toDeliveryRecord } from '@/modules/checkout/infrastructure/mappers/delivery-record.mapper';
import {
  toTransactionItemRecord,
  toTransactionRecord,
} from '@/modules/checkout/infrastructure/mappers/transaction-record.mapper';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

async function findItemDetails(
  manager: EntityManager,
  transactionId: string,
): Promise<TransactionItemDetails[]> {
  const items = await manager.find(TransactionItemEntity, { where: { transactionId } });
  const products = await manager.find(ProductEntity, {
    where: { id: In(items.map((item) => item.productId)) },
    order: { name: 'ASC', id: 'ASC' },
  });
  const copies = await manager.find(AssignedCopyEntity, {
    where: { transactionItemId: In(items.map((item) => item.id)) },
    order: { copyNumber: 'ASC' },
  });
  return products.flatMap((product) =>
    items
      .filter((item) => item.productId === product.id)
      .map((item) => ({
        item: toTransactionItemRecord(item),
        product: toProductRecord(product),
        assignedCopies: copies
          .filter((copy) => copy.transactionItemId === item.id)
          .map((copy) => copy.copyNumber),
      })),
  );
}

export class TypeOrmTransactionReader implements TransactionReader {
  constructor(protected readonly manager: EntityManager) {}

  findDetails(id: string): Promise<TransactionDetails | null> {
    return this.manager.transaction('REPEATABLE READ', async (manager) => {
      const transaction = await manager.findOne(TransactionEntity, { where: { id } });
      if (!transaction) return null;
      const customer = await manager.findOneByOrFail(CustomerEntity, {
        id: transaction.customerId,
      });
      const delivery = await manager.findOneByOrFail(DeliveryEntity, { transactionId: id });
      return {
        transaction: toTransactionRecord(transaction),
        customer: toCustomerRecord(customer),
        delivery: toDeliveryRecord(delivery),
        items: await findItemDetails(manager, id),
      };
    });
  }

  async findItems(transactionId: string): Promise<TransactionItemRecord[]> {
    const rows = await this.manager.find(TransactionItemEntity, {
      where: { transactionId },
      order: { productId: 'ASC' },
    });
    return rows.map(toTransactionItemRecord);
  }

  async findByIdempotencyKey(key: string): Promise<TransactionRecord | null> {
    const row = await this.manager.findOneBy(TransactionEntity, { idempotencyKey: key });
    return row ? toTransactionRecord(row) : null;
  }

  async findByReference(reference: string): Promise<TransactionRecord | null> {
    const row = await this.manager.findOneBy(TransactionEntity, { reference });
    return row ? toTransactionRecord(row) : null;
  }

  listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]> {
    return this.manager.transaction(async (manager) => {
      const rows = await manager
        .createQueryBuilder(TransactionEntity, 't')
        .where('t.status = :status AND t.created_at < :cutoff', {
          status: TransactionStatus.Pending,
          cutoff,
        })
        .orderBy('t.created_at', 'ASC')
        .limit(limit)
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .getMany();
      return rows.map(toTransactionRecord);
    });
  }
}
