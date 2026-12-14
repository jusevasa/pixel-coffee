import { Column, Entity, PrimaryColumn } from 'typeorm';
import { bigintToNumber } from '@/database/transformers';
import { ProductRecord } from '@/modules/catalog/domain/product';

@Entity({ name: 'products' })
export class ProductOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('text')
  slug!: string;

  @Column('text')
  name!: string;

  @Column('text')
  description!: string;

  @Column('text', { name: 'image_path' })
  imagePath!: string;

  @Column('bigint', { name: 'price_in_cents', transformer: bigintToNumber })
  priceInCents!: number;

  @Column('integer', { name: 'edition_size' })
  editionSize!: number;

  @Column('integer')
  stock!: number;

  @Column('integer', { name: 'next_copy_number' })
  nextCopyNumber!: number;
}

export function toProductRecord(row: ProductOrmEntity): ProductRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    imagePath: row.imagePath,
    priceInCents: row.priceInCents,
    editionSize: row.editionSize,
    stock: row.stock,
    nextCopyNumber: row.nextCopyNumber,
  };
}
