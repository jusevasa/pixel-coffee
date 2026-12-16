import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';

export function toProductRecord(row: ProductEntity): ProductRecord {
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
