import { TransactionRepository } from '@/modules/checkout/application/ports/out/repositories/transaction.repository.port';
import { NewTransaction } from '@/modules/checkout/domain/interfaces/new-transaction.interface';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { TransactionPatch } from '@/modules/checkout/domain/interfaces/transaction-patch.interface';
import { TransactionEntity } from '@/modules/checkout/infrastructure/entities/transaction.entity';
import { TransactionItemEntity } from '@/modules/checkout/infrastructure/entities/transaction-item.entity';
import { toTransactionRecord } from '@/modules/checkout/infrastructure/mappers/transaction-record.mapper';
import { TypeOrmTransactionReader } from '@/modules/checkout/infrastructure/readers/typeorm/typeorm-transaction.reader';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

export class TypeOrmTransactionRepository
  extends TypeOrmTransactionReader
  implements TransactionRepository
{
  async lock(id: string): Promise<TransactionRecord | null> {
    const row = await this.manager.findOne(TransactionEntity, {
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
    await this.manager.insert(TransactionEntity, {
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
      TransactionItemEntity,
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
      .update(TransactionEntity)
      .set({ ...patch, updatedAt: now })
      .where('id = :id AND status IN (:...from)', { id, from })
      .returning('*')
      .execute();
    const raw = result.raw as Record<string, unknown>[];
    if (raw.length === 0) return null;
    const row = await this.manager.findOneByOrFail(TransactionEntity, { id });
    return toTransactionRecord(row);
  }
}
