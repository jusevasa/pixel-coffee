import { DataSource } from 'typeorm';
import { loadDotEnv } from '@/config/load-dot-env';
import { migrationDataSourceOptions } from './migration-options';
import { SEED_PRODUCTS } from './seed-data';

export async function seedProducts(ds: DataSource): Promise<void> {
  for (const product of SEED_PRODUCTS) {
    await ds.query(
      `INSERT INTO products
         (slug, name, description, image_path, price_in_cents, edition_size, stock, next_copy_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (slug) DO NOTHING`,
      [
        product.slug,
        product.name,
        product.description,
        product.imagePath,
        product.priceInCents,
        product.editionSize,
        product.stock,
        product.nextCopyNumber,
      ],
    );
  }
}

async function main(): Promise<void> {
  loadDotEnv();
  const ds = new DataSource(migrationDataSourceOptions(process.env));
  await ds.initialize();
  try {
    await seedProducts(ds);
  } finally {
    await ds.destroy();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
