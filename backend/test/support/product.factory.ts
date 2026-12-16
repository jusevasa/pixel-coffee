import { randomUUID } from 'node:crypto';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';

export function buildProduct(overrides: Partial<ProductRecord> = {}): ProductRecord {
  return {
    id: randomUUID(),
    slug: `slug-${randomUUID().slice(0, 8)}`,
    name: 'Tinto espacial',
    description: 'Una taza que flota',
    imagePath: 'products/tinto.v1.webp',
    priceInCents: 9000000,
    editionSize: 10,
    stock: 3,
    nextCopyNumber: 1,
    ...overrides,
  };
}
