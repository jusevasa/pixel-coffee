import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'assigned_copies' })
export class AssignedCopyEntity {
  @PrimaryColumn('uuid', { name: 'product_id' })
  productId!: string;

  @PrimaryColumn('integer', { name: 'copy_number' })
  copyNumber!: number;

  @Column('uuid', { name: 'transaction_item_id' })
  transactionItemId!: string;
}
