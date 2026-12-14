import { Column, Entity, PrimaryColumn } from 'typeorm';
import { bigintToNumber } from '@/database/transformers';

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
