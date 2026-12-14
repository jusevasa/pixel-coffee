import { ProductRecord } from '@/modules/catalog/domain/product';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';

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
