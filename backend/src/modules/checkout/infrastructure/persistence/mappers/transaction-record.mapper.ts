import { CardBrand } from '@/modules/checkout/domain/card-brand.types';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { TransactionItemRecord } from '@/modules/checkout/domain/records/transaction-item.record';
import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';
import { TransactionOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction.orm-entity';
import { TransactionItemOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction-item.orm-entity';

export function toTransactionRecord(row: TransactionOrmEntity): TransactionRecord {
  return {
    id: row.id,
    reference: row.reference,
    idempotencyKey: row.idempotencyKey,
    requestFingerprint: row.requestFingerprint,
    customerId: row.customerId,
    amounts: {
      subtotalInCents: row.subtotalInCents,
      baseFeeInCents: row.baseFeeInCents,
      deliveryFeeInCents: row.deliveryFeeInCents,
      totalInCents: row.totalInCents,
    },
    cardBrand: row.cardBrand as CardBrand,
    cardLast4: row.cardLast4 as string,
    installments: row.installments as number,
    paymentProvider: row.paymentProvider,
    reservationExpiresAt: row.reservationExpiresAt,
    status: row.status as TransactionStatus,
    statusMessage: row.statusMessage,
    gatewayTransactionId: row.gatewayTransactionId,
    needsReview: row.needsReview,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    finalizedAt: row.finalizedAt,
  };
}

export function toTransactionItemRecord(row: TransactionItemOrmEntity): TransactionItemRecord {
  return {
    id: row.id,
    transactionId: row.transactionId,
    productId: row.productId,
    quantity: row.quantity,
    unitPriceInCents: row.unitPriceInCents,
    subtotalInCents: row.subtotalInCents,
  };
}
