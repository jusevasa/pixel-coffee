import { Column, Entity, PrimaryColumn } from 'typeorm';
import { bigintToNumber } from '@/database/transformers';

@Entity({ name: 'transaction_items' })
export class TransactionItemOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('uuid', { name: 'transaction_id' })
  transactionId!: string;

  @Column('uuid', { name: 'product_id' })
  productId!: string;

  @Column('integer')
  quantity!: number;

  @Column('bigint', { name: 'unit_price_in_cents', transformer: bigintToNumber })
  unitPriceInCents!: number;

  @Column('bigint', { name: 'subtotal_in_cents', transformer: bigintToNumber })
  subtotalInCents!: number;

  @Column('timestamptz', { name: 'created_at' })
  createdAt!: Date;
}
