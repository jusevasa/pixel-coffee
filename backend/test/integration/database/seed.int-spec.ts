import { ownerTestDataSource, resetTestDb, selectRows } from '@test/support/test-db';
import { DataSource } from 'typeorm';
import { seedProducts } from '@/database/seed';

describe('seed', () => {
  let ds: DataSource;

  beforeEach(async () => {
    await resetTestDb();
    ds = await ownerTestDataSource();
  });

  afterEach(async () => {
    await ds.destroy();
  });

  it('seeds the 28 products with the expected stock and next copy', async () => {
    await seedProducts(ds);
    const rows = await selectRows<{
      slug: string;
      stock: number;
      next_copy_number: number;
      image_path: string;
    }>(ds, `SELECT slug, stock, next_copy_number, image_path FROM products`);
    expect(rows).toHaveLength(28);
    expect(rows.every((row) => row.image_path === `products/${row.slug}.v1.webp`)).toBe(true);
    const bySlug = Object.fromEntries(rows.map((row) => [row.slug, row]));
    expect(bySlug['tinto-espacial']).toMatchObject({ stock: 7, next_copy_number: 4 });
    expect(bySlug['tinto-espacial'].image_path).toBe('products/tinto-espacial.v1.webp');
    expect(bySlug['grano-dormilon']).toMatchObject({ stock: 0, next_copy_number: 26 });
    expect(bySlug['grano-vueltiao']).toMatchObject({ stock: 2, next_copy_number: 24 });
    expect(bySlug['gato-barista']).toMatchObject({ stock: 15, next_copy_number: 1 });
  });

  it('seed_is_idempotent_and_keeps_current_stock', async () => {
    await seedProducts(ds);
    await ds.query(`UPDATE products SET stock = 5 WHERE slug = 'tinto-espacial'`);
    await seedProducts(ds);
    const [row] = await selectRows<{ stock: number }>(
      ds,
      `SELECT stock FROM products WHERE slug = 'tinto-espacial'`,
    );
    expect(row.stock).toBe(5);
    const [{ count }] = await selectRows<{ count: number }>(
      ds,
      `SELECT count(*)::int AS count FROM products`,
    );
    expect(count).toBe(28);
  });
});
