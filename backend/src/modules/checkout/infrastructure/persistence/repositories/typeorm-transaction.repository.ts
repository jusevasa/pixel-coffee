import { EntityManager } from 'typeorm';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import { toProductRecord } from '@/modules/catalog/infrastructure/product-record.mapper';
import { TransactionRepository } from '@/modules/checkout/application/ports/out/transaction.repository.port';
import { NewTransaction } from '@/modules/checkout/domain/records/new-transaction';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { TransactionPatch } from '@/modules/checkout/domain/records/transaction-patch';
import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';
import { AssignedCopyOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/assigned-copy.orm-entity';
import { CustomerOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/customer.orm-entity';
import { DeliveryOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/delivery.orm-entity';
import { TransactionOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction.orm-entity';
import { toCustomerRecord } from '@/modules/checkout/infrastructure/persistence/mappers/customer-record.mapper';
import { toDeliveryRecord } from '@/modules/checkout/infrastructure/persistence/mappers/delivery-record.mapper';
import { toTransactionRecord } from '@/modules/checkout/infrastructure/persistence/mappers/transaction-record.mapper';

export class TypeOrmTransactionRepository implements TransactionRepository {
  constructor(private readonly manager: EntityManager) {}

  findDetails(id: string): Promise<TransactionDetails | null> {
    return this.manager.transaction('REPEATABLE READ', async (manager) => {
      const transaction = await manager.findOne(TransactionOrmEntity, { where: { id } });
      if (!transaction) return null;
      const product = await manager.findOneByOrFail(ProductOrmEntity, {
        id: transaction.productId,
      });
      const customer = await manager.findOneByOrFail(CustomerOrmEntity, {
        id: transaction.customerId,
      });
      const delivery = await manager.findOneByOrFail(DeliveryOrmEntity, { transactionId: id });
      const copies = await manager.find(AssignedCopyOrmEntity, {
        where: { transactionId: id },
        order: { copyNumber: 'ASC' },
      });
      return {
        transaction: toTransactionRecord(transaction),
        product: toProductRecord(product),
        customer: toCustomerRecord(customer),
        delivery: toDeliveryRecord(delivery),
        assignedCopies: copies.map((c) => c.copyNumber),
      };
    });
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
        .where('t.status = :status AND t.created_at < :cutoff', { status: 'PENDING', cutoff })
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
      productId: transaction.productId,
      quantity: transaction.quantity,
      unitPriceInCents: transaction.amounts.unitPriceInCents,
      baseFeeInCents: transaction.amounts.baseFeeInCents,
      deliveryFeeInCents: transaction.amounts.deliveryFeeInCents,
      totalInCents: transaction.amounts.totalInCents,
      currency: 'COP',
      status: 'PENDING',
      reservationExpiresAt: transaction.reservationExpiresAt,
      needsReview: false,
      cardBrand: transaction.cardBrand,
      cardLast4: transaction.cardLast4,
      installments: transaction.installments,
      paymentProvider: transaction.paymentProvider,
      createdAt: transaction.createdAt,
      updatedAt: transaction.createdAt,
    });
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
