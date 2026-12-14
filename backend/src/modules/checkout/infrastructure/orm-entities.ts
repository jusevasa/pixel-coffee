import { Column, Entity, PrimaryColumn } from 'typeorm';
import { bigintToNumber } from '../../../database/transformers';

@Entity({ name: 'customers' })
export class CustomerOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('citext')
  email!: string;

  @Column('text', { name: 'full_name' })
  fullName!: string;

  @Column('text')
  phone!: string;

  @Column('timestamptz', { name: 'created_at' })
  createdAt!: Date;

  @Column('timestamptz', { name: 'updated_at' })
  updatedAt!: Date;
}

@Entity({ name: 'transactions' })
export class TransactionOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('text')
  reference!: string;

  @Column('uuid', { name: 'idempotency_key' })
  idempotencyKey!: string;

  @Column('uuid', { name: 'customer_id' })
  customerId!: string;

  @Column('uuid', { name: 'product_id' })
  productId!: string;

  @Column('integer')
  quantity!: number;

  @Column('bigint', { name: 'unit_price_in_cents', transformer: bigintToNumber })
  unitPriceInCents!: number;

  @Column('bigint', { name: 'base_fee_in_cents', transformer: bigintToNumber })
  baseFeeInCents!: number;

  @Column('bigint', { name: 'delivery_fee_in_cents', transformer: bigintToNumber })
  deliveryFeeInCents!: number;

  @Column('bigint', { name: 'total_in_cents', transformer: bigintToNumber })
  totalInCents!: number;

  @Column('char', { length: 3 })
  currency!: string;

  @Column('text')
  status!: string;

  @Column('timestamptz', { name: 'reservation_expires_at' })
  reservationExpiresAt!: Date;

  @Column('char', { name: 'request_fingerprint', length: 64 })
  requestFingerprint!: string;

  @Column('boolean', { name: 'needs_review' })
  needsReview!: boolean;

  @Column('text', { name: 'wompi_transaction_id', nullable: true })
  wompiTransactionId!: string | null;

  @Column('text', { name: 'status_message', nullable: true })
  statusMessage!: string | null;

  @Column('text', { name: 'card_brand', nullable: true })
  cardBrand!: string | null;

  @Column('char', { name: 'card_last4', length: 4, nullable: true })
  cardLast4!: string | null;

  @Column('integer', { nullable: true })
  installments!: number | null;

  @Column('timestamptz', { name: 'created_at' })
  createdAt!: Date;

  @Column('timestamptz', { name: 'updated_at' })
  updatedAt!: Date;

  @Column('timestamptz', { name: 'finalized_at', nullable: true })
  finalizedAt!: Date | null;
}

@Entity({ name: 'deliveries' })
export class DeliveryOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('uuid', { name: 'transaction_id' })
  transactionId!: string;

  @Column('text', { name: 'recipient_name' })
  recipientName!: string;

  @Column('text')
  phone!: string;

  @Column('text', { name: 'city_code' })
  cityCode!: string;

  @Column('text', { name: 'address_line' })
  addressLine!: string;

  @Column('text', { name: 'address_detail', nullable: true })
  addressDetail!: string | null;

  @Column('bigint', { name: 'fee_in_cents', transformer: bigintToNumber })
  feeInCents!: number;

  @Column('text')
  status!: string;

  @Column('text', { name: 'cancel_reason', nullable: true })
  cancelReason!: string | null;

  @Column('timestamptz', { name: 'created_at' })
  createdAt!: Date;

  @Column('timestamptz', { name: 'updated_at' })
  updatedAt!: Date;
}

@Entity({ name: 'assigned_copies' })
export class AssignedCopyOrmEntity {
  @PrimaryColumn('uuid', { name: 'product_id' })
  productId!: string;

  @PrimaryColumn('integer', { name: 'copy_number' })
  copyNumber!: number;

  @Column('uuid', { name: 'transaction_id' })
  transactionId!: string;
}
