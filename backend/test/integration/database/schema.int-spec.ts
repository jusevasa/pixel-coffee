import { appDataSource, ownerTestDataSource, resetTestDb, selectRows } from '@test/support/test-db';
import { DataSource } from 'typeorm';
import { seedProducts } from '@/database/seed';

describe('schema', () => {
  let owner: DataSource;
  let app: DataSource;

  beforeAll(async () => {
    await resetTestDb();
    owner = await ownerTestDataSource();
    app = await appDataSource();
    await seedProducts(owner);
  });

  afterAll(async () => {
    await app.destroy();
    await owner.destroy();
  });

  it('creates all tables and the reference sequence', async () => {
    const tables: { table_name: string }[] = await owner.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`,
    );
    const names = tables.map((row) => row.table_name);
    expect(names).toEqual(
      expect.arrayContaining([
        'products',
        'customers',
        'transactions',
        'transaction_items',
        'deliveries',
        'assigned_copies',
      ]),
    );
    const sequences: { sequencename: string }[] = await owner.query(
      `SELECT sequencename FROM pg_sequences WHERE schemaname = 'public'`,
    );
    expect(sequences.map((row) => row.sequencename)).toContain('transaction_reference_seq');
  });

  it('rejects negative stock', async () => {
    await expect(owner.query(`UPDATE products SET stock = -1`)).rejects.toThrow(
      /products_stock_check/,
    );
  });

  it('rejects a duplicated copy number for the same product', async () => {
    const [product] = await selectRows<{ id: string }>(owner, `SELECT id FROM products LIMIT 1`);
    const [customer] = await selectRows<{ id: string }>(
      owner,
      `INSERT INTO customers (email, full_name, phone) VALUES ('a@b.co', 'Ana', '3000000000') RETURNING id`,
    );
    const [transaction] = await selectRows<{ id: string }>(
      owner,
      `INSERT INTO transactions
         (reference, idempotency_key, customer_id, subtotal_in_cents,
          base_fee_in_cents, delivery_fee_in_cents, total_in_cents, status,
          reservation_expires_at, request_fingerprint, payment_provider)
       VALUES ('PC-000001-3F9A1C', gen_random_uuid(), $1, 100, 10, 10, 120, 'PENDING', now(), repeat('a', 64), 'acquirer')
       RETURNING id`,
      [customer.id],
    );
    const [item] = await selectRows<{ id: string }>(
      owner,
      `INSERT INTO transaction_items
         (id, transaction_id, product_id, quantity, unit_price_in_cents, subtotal_in_cents, created_at)
       VALUES (gen_random_uuid(), $1, $2, 1, 100, 100, now())
       RETURNING id`,
      [transaction.id, product.id],
    );
    const insert = `INSERT INTO assigned_copies (transaction_item_id, product_id, copy_number) VALUES ($1, $2, 1)`;
    await owner.query(insert, [item.id, product.id]);
    await expect(owner.query(insert, [item.id, product.id])).rejects.toThrow(
      /assigned_copies_pkey/,
    );
  });

  it('the app user can read and write data but cannot change the schema', async () => {
    await expect(
      app.query(`UPDATE products SET stock = stock WHERE slug = 'tinto-espacial'`),
    ).resolves.toBeDefined();
    const [{ value }] = await selectRows<{ value: string }>(
      app,
      `SELECT nextval('transaction_reference_seq') AS value`,
    );
    expect(Number(value)).toBeGreaterThan(0);
    await expect(app.query(`CREATE TABLE x (id int)`)).rejects.toThrow(/permission denied/);
    await expect(app.query(`DROP TABLE products`)).rejects.toThrow(
      /must be owner|permission denied/,
    );
  });
});
