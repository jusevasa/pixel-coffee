import { EntityManager, In } from 'typeorm';
import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';
import { toProductRecord } from '@/modules/catalog/infrastructure/mappers/product-record.mapper';
import { TransactionRepository } from '@/modules/checkout/application/ports/out/transaction.repository.port';
import { NewTransaction } from '@/modules/checkout/domain/interfaces/new-transaction.interface';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { TransactionItemRecord } from '@/modules/checkout/domain/interfaces/transaction-item.interface';
import { TransactionItemDetails } from '@/modules/checkout/domain/interfaces/transaction-item-details.interface';
import { TransactionPatch } from '@/modules/checkout/domain/interfaces/transaction-patch.interface';
import { AssignedCopyOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/assigned-copy.orm-entity';
import { CustomerOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/customer.orm-entity';
import { DeliveryOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/delivery.orm-entity';
import { TransactionOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction.orm-entity';
import { TransactionItemOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction-item.orm-entity';
import { toCustomerRecord } from '@/modules/checkout/infrastructure/persistence/mappers/customer-record.mapper';
import { toDeliveryRecord } from '@/modules/checkout/infrastructure/persistence/mappers/delivery-record.mapper';
import {
  toTransactionItemRecord,
  toTransactionRecord,
} from '@/modules/checkout/infrastructure/persistence/mappers/transaction-record.mapper';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

async function findItemDetails(
  manager: EntityManager,
  transactionId: string,
): Promise<TransactionItemDetails[]> {
  const items = await manager.find(TransactionItemOrmEntity, { where: { transactionId } });
  const products = await manager.find(ProductEntity, {
    where: { id: In(items.map((item) => item.productId)) },
    order: { name: 'ASC', id: 'ASC' },
  });
  const copies = await manager.find(AssignedCopyOrmEntity, {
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

export class TypeOrmTransactionRepository implements TransactionRepository {
  constructor(private readonly manager: EntityManager) {}

  findDetails(id: string): Promise<TransactionDetails | null> {
    return this.manager.transaction('REPEATABLE READ', async (manager) => {
      const transaction = await manager.findOne(TransactionOrmEntity, { where: { id } });
      if (!transaction) return null;
      const customer = await manager.findOneByOrFail(CustomerOrmEntity, {
        id: transaction.customerId,
      });
      const delivery = await manager.findOneByOrFail(DeliveryOrmEntity, { transactionId: id });
      return {
        transaction: toTransactionRecord(transaction),
        customer: toCustomerRecord(customer),
        delivery: toDeliveryRecord(delivery),
        items: await findItemDetails(manager, id),
      };
    });
  }

  async findItems(transactionId: string): Promise<TransactionItemRecord[]> {
    const rows = await this.manager.find(TransactionItemOrmEntity, {
      where: { transactionId },
      order: { productId: 'ASC' },
    });
    return rows.map(toTransactionItemRecord);
  }

  async findByIdempotencyKey(key: string): Promise<TransactionRecord | null> {
    const row = await this.manager.findOneBy(TransactionOrmEntity, { idempotencyKey: key });
    return row ? toTransactionRecord(row) : null;
  }

  async findByReference(reference: string): Promise<TransactionRecord | null> {
    const row = await this.manager.findOneBy(TransactionOrmEntity, { reference });
    return row ? toTransactionRecord(row) : null;
  }

  listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]> {
    return this.manager.transaction(async (manager) => {
      const rows = await manager
        .createQueryBuilder(TransactionOrmEntity, 't')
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

  async lock(id: string): Promise<TransactionRecord | null> {
    const row = await this.manager.findOne(TransactionOrmEntity, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    return row ? toTransactionRecord(row) : null;
  }

  async nextReferenceNumber(): Promise<number> {
    const rows: { n: string }[] = await this.manager.query(
      `SELECT nextval('transaction_reference_seq') AS n`,
    );
    return Number(rows[0].n);
  }

  async insert(transaction: NewTransaction): Promise<void> {
    await this.manager.insert(TransactionOrmEntity, {
      id: transaction.id,
      reference: transaction.reference,
      idempotencyKey: transaction.idempotencyKey,
      requestFingerprint: transaction.requestFingerprint,
      customerId: transaction.customerId,
      subtotalInCents: transaction.amounts.subtotalInCents,
      baseFeeInCents: transaction.amounts.baseFeeInCents,
      deliveryFeeInCents: transaction.amounts.deliveryFeeInCents,
      totalInCents: transaction.amounts.totalInCents,
      currency: 'COP',
      status: TransactionStatus.Pending,
      reservationExpiresAt: transaction.reservationExpiresAt,
      needsReview: false,
      cardBrand: transaction.cardBrand,
      cardLast4: transaction.cardLast4,
      installments: transaction.installments,
      paymentProvider: transaction.paymentProvider,
      createdAt: transaction.createdAt,
      updatedAt: transaction.createdAt,
    });
    await this.manager.insert(
      TransactionItemOrmEntity,
      transaction.items.map((item) => ({
        id: item.id,
        transactionId: transaction.id,
        productId: item.productId,
        quantity: item.quantity,
        unitPriceInCents: item.unitPriceInCents,
        subtotalInCents: item.subtotalInCents,
        createdAt: transaction.createdAt,
      })),
    );
  }

  async update(
    id: string,
    from: readonly TransactionStatus[],
    patch: TransactionPatch,
    now: Date,
  ): Promise<TransactionRecord | null> {
    if (from.length === 0) return null;
    const result = await this.manager
      .createQueryBuilder()
      .update(TransactionOrmEntity)
      .set({ ...patch, updatedAt: now })
      .where('id = :id AND status IN (:...from)', { id, from })
      .returning('*')
      .execute();
    const raw = result.raw as Record<string, unknown>[];
    if (raw.length === 0) return null;
    const row = await this.manager.findOneByOrFail(TransactionOrmEntity, { id });
    return toTransactionRecord(row);
  }
}
