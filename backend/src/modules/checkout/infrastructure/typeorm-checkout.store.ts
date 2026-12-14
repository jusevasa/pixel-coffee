import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import { toProductRecord } from '@/modules/catalog/infrastructure/product-record.mapper';
import {
  CheckoutStore,
  CheckoutTx,
  CustomerInput,
  CustomerRecord,
  DeliveryRecord,
  NewDelivery,
  NewTransaction,
  TransactionDetails,
  TransactionPatch,
  TransactionRecord,
} from '@/modules/checkout/application/checkout-store.port';
import { DeliveryStatus, TransactionStatus } from '@/modules/checkout/domain/transaction-status';
import { CardBrand, CityCode } from '@/modules/checkout/domain/values';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { Result } from '@/shared/result.types';
import {
  AssignedCopyOrmEntity,
  CustomerOrmEntity,
  DeliveryOrmEntity,
  TransactionOrmEntity,
} from './orm-entities';

const UNIQUE_VIOLATION = '23505';
const IDEMPOTENCY_CONSTRAINT = 'transactions_idempotency_key_key';

class RolledBack extends Error {
  constructor(readonly result: Result<never, AppError>) {
    super('rolled back');
  }
}

function isIdempotencyViolation(error: unknown): boolean {
  const driver = (error as { driverError?: { code?: string; constraint?: string } }).driverError;
  return driver?.code === UNIQUE_VIOLATION && driver.constraint === IDEMPOTENCY_CONSTRAINT;
}

function toTransactionRecord(row: TransactionOrmEntity): TransactionRecord {
  return {
    id: row.id,
    reference: row.reference,
    idempotencyKey: row.idempotencyKey,
    requestFingerprint: row.requestFingerprint,
    customerId: row.customerId,
    productId: row.productId,
    quantity: row.quantity,
    amounts: {
      unitPriceInCents: row.unitPriceInCents,
      subtotalInCents: row.unitPriceInCents * row.quantity,
      baseFeeInCents: row.baseFeeInCents,
      deliveryFeeInCents: row.deliveryFeeInCents,
      totalInCents: row.totalInCents,
    },
    cardBrand: row.cardBrand as CardBrand,
    cardLast4: row.cardLast4 as string,
    installments: row.installments as number,
    reservationExpiresAt: row.reservationExpiresAt,
    status: row.status as TransactionStatus,
    statusMessage: row.statusMessage,
    wompiTransactionId: row.wompiTransactionId,
    needsReview: row.needsReview,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    finalizedAt: row.finalizedAt,
  };
}

function toCustomerRecord(row: CustomerOrmEntity): CustomerRecord {
  return { id: row.id, email: row.email, fullName: row.fullName, phone: row.phone };
}

function toDeliveryRecord(row: DeliveryOrmEntity): DeliveryRecord {
  return {
    id: row.id,
    transactionId: row.transactionId,
    recipientName: row.recipientName,
    phone: row.phone,
    cityCode: row.cityCode as CityCode,
    addressLine: row.addressLine,
    addressDetail: row.addressDetail,
    feeInCents: row.feeInCents,
    status: row.status as DeliveryStatus,
    cancelReason: row.cancelReason,
  };
}

class TypeOrmCheckoutTx implements CheckoutTx {
  constructor(private readonly manager: EntityManager) {}

  async lockTransaction(id: string): Promise<TransactionRecord | null> {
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

  async reserveStock(productId: string, quantity: number): Promise<boolean> {
    const [, affected]: [unknown, number] = await this.manager.query(
      `UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1`,
      [quantity, productId],
    );
    return affected === 1;
  }

  async releaseStock(productId: string, quantity: number): Promise<void> {
    await this.manager.query(`UPDATE products SET stock = stock + $1 WHERE id = $2`, [
      quantity,
      productId,
    ]);
  }

  async lockProduct(productId: string): Promise<ProductRecord | null> {
    const row = await this.manager.findOne(ProductOrmEntity, {
      where: { id: productId },
      lock: { mode: 'pessimistic_write' },
    });
    return row ? toProductRecord(row) : null;
  }

  async advanceNextCopyNumber(productId: string, quantity: number): Promise<void> {
    await this.manager.query(
      `UPDATE products SET next_copy_number = next_copy_number + $1 WHERE id = $2`,
      [quantity, productId],
    );
  }

  async upsertCustomer(input: CustomerInput, now: Date): Promise<CustomerRecord> {
    const rows: {
      id: string;
      email: string;
      full_name: string;
      phone: string;
    }[] = await this.manager.query(
      `INSERT INTO customers (email, full_name, phone, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $4)
       ON CONFLICT (email) DO UPDATE
         SET full_name = EXCLUDED.full_name, phone = EXCLUDED.phone, updated_at = EXCLUDED.updated_at
       RETURNING id, email, full_name, phone`,
      [input.email, input.fullName, input.phone, now],
    );
    const row = rows[0];
    return { id: row.id, email: row.email, fullName: row.full_name, phone: row.phone };
  }

  async insertTransaction(t: NewTransaction): Promise<void> {
    await this.manager.insert(TransactionOrmEntity, {
      id: t.id,
      reference: t.reference,
      idempotencyKey: t.idempotencyKey,
      requestFingerprint: t.requestFingerprint,
      customerId: t.customerId,
      productId: t.productId,
      quantity: t.quantity,
      unitPriceInCents: t.amounts.unitPriceInCents,
      baseFeeInCents: t.amounts.baseFeeInCents,
      deliveryFeeInCents: t.amounts.deliveryFeeInCents,
      totalInCents: t.amounts.totalInCents,
      currency: 'COP',
      status: 'PENDING',
      reservationExpiresAt: t.reservationExpiresAt,
      needsReview: false,
      cardBrand: t.cardBrand,
      cardLast4: t.cardLast4,
      installments: t.installments,
      createdAt: t.createdAt,
      updatedAt: t.createdAt,
    });
  }

  async insertDelivery(d: NewDelivery, now: Date): Promise<void> {
    await this.manager.insert(DeliveryOrmEntity, {
      id: d.id,
      transactionId: d.transactionId,
      recipientName: d.recipientName,
      phone: d.phone,
      cityCode: d.cityCode,
      addressLine: d.addressLine,
      addressDetail: d.addressDetail,
      feeInCents: d.feeInCents,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    });
  }

  async updateTransaction(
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

  async setDeliveryStatus(
    transactionId: string,
    status: DeliveryStatus,
    now: Date,
    reason: string | null = null,
  ): Promise<void> {
    await this.manager.update(
      DeliveryOrmEntity,
      { transactionId },
      { status, cancelReason: reason, updatedAt: now },
    );
  }

  async insertAssignedCopies(
    transactionId: string,
    productId: string,
    copyNumbers: readonly number[],
  ): Promise<void> {
    if (copyNumbers.length === 0) return;
    await this.manager.insert(
      AssignedCopyOrmEntity,
      copyNumbers.map((copyNumber) => ({ transactionId, productId, copyNumber })),
    );
  }
}

@Injectable()
export class TypeOrmCheckoutStore implements CheckoutStore {
  constructor(private readonly dataSource: DataSource) {}

  async inTransaction<T>(
    work: (tx: CheckoutTx) => Promise<Result<T, AppError>>,
  ): Promise<Result<T, AppError>> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const result = await work(new TypeOrmCheckoutTx(manager));
        if (!result.ok) throw new RolledBack(result);
        return result;
      });
    } catch (error) {
      if (error instanceof RolledBack) return error.result;
      if (isIdempotencyViolation(error)) {
        return { ok: false, error: AppErrors.conflict('DUPLICATE_IDEMPOTENCY_KEY') };
      }
      throw error;
    }
  }

  findDetails(transactionId: string): Promise<TransactionDetails | null> {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const transaction = await manager.findOne(TransactionOrmEntity, {
        where: { id: transactionId },
      });
      if (!transaction) return null;
      const product = await manager.findOneByOrFail(ProductOrmEntity, {
        id: transaction.productId,
      });
      const customer = await manager.findOneByOrFail(CustomerOrmEntity, {
        id: transaction.customerId,
      });
      const delivery = await manager.findOneByOrFail(DeliveryOrmEntity, { transactionId });
      const copies = await manager.find(AssignedCopyOrmEntity, {
        where: { transactionId },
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
    const row = await this.dataSource.manager.findOneBy(TransactionOrmEntity, {
      idempotencyKey: key,
    });
    return row ? toTransactionRecord(row) : null;
  }

  async findByReference(reference: string): Promise<TransactionRecord | null> {
    const row = await this.dataSource.manager.findOneBy(TransactionOrmEntity, { reference });
    return row ? toTransactionRecord(row) : null;
  }

  listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]> {
    return this.dataSource.transaction(async (manager) => {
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
}
