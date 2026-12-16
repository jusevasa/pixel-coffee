import { EntityManager } from 'typeorm';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';

export async function insertProducts(
  manager: EntityManager,
  products: readonly ProductRecord[],
): Promise<void> {
  for (const p of products) {
    await manager.query(
      `INSERT INTO products
         (id, slug, name, description, image_path, price_in_cents, edition_size, stock, next_copy_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        p.id,
        p.slug,
        p.name,
        p.description,
        p.imagePath,
        p.priceInCents,
        p.editionSize,
        p.stock,
        p.nextCopyNumber,
      ],
    );
  }
}
