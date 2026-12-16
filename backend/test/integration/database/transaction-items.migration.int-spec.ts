import { ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import { DataSource, QueryRunner } from 'typeorm';
import { InitialSchema1797120000000 } from '@/database/migrations/1797120000000-InitialSchema';
import { NeutralPaymentGateway1797260000000 } from '@/database/migrations/1797260000000-NeutralPaymentGateway';
import { TransactionItems1797400000000 } from '@/database/migrations/1797400000000-TransactionItems';

const SCHEMA = 'transaction_items_migration';

interface ItemRow {
  id: string;
  transaction_id: string;
  product_id: string;
  quantity: number;
  unit_price_in_cents: string;
  subtotal_in_cents: string;
}

interface Seeded {
  productId: string;
  transactionId: string;
}

describe('TransactionItems migration', () => {
  let owner: DataSource;
  let runner: QueryRunner;
  const migration = new TransactionItems1797400000000();

  beforeAll(async () => {
    await resetTestDb();
    owner = await ownerTestDataSource();
    runner = owner.createQueryRunner();
    await runner.connect();
  });

  beforeEach(async () => {
    await runner.query('RESET search_path');
    await runner.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
    await runner.query(`CREATE SCHEMA ${SCHEMA}`);
    await runner.query(`SET search_path TO ${SCHEMA}, public`);
    await new InitialSchema1797120000000().up(runner);
    await new NeutralPaymentGateway1797260000000().up(runner);
  });

  afterAll(async () => {
    await runner.query('RESET search_path');
    await runner.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
    await runner.release();
    await owner.destroy();
  });

  const columnsOf = async (schema: string, table: string): Promise<string[]> => {
    const rows: { column_name: string }[] = await runner.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = $2`,
      [schema, table],
    );
    return rows.map((row) => row.column_name);
  };

  const constraintsOf = async (table: string): Promise<string[]> => {
    const rows: { conname: string }[] = await runner.query(
      `SELECT conname FROM pg_constraint WHERE conrelid = $1::regclass`,
      [table],
    );
    return rows.map((row) => row.conname);
  };

  const indexesOf = async (table: string): Promise<string[]> => {
    const rows: { indexname: string }[] = await runner.query(
      `SELECT indexname FROM pg_indexes WHERE schemaname = $1 AND tablename = $2`,
      [SCHEMA, table],
    );
    return rows.map((row) => row.indexname);
  };

  async function insertProduct(slug: string): Promise<string> {
    const [product]: { id: string }[] = await runner.query(
      `INSERT INTO products
         (slug, name, description, image_path, price_in_cents, edition_size, stock, next_copy_number)
       VALUES ($1, 'Tinto espacial', 'Una lámina', 'products/tinto.webp', 9000000, 10, 5, 6)
       RETURNING id`,
      [slug],
    );
    return product.id;
  }

  async function seedOldPurchase(): Promise<Seeded> {
    const productId = await insertProduct('tinto-espacial');
    const [customer]: { id: string }[] = await runner.query(
      `INSERT INTO customers (email, full_name, phone)
       VALUES ('laura@correo.com', 'Laura Gómez', '3001234567') RETURNING id`,
    );
    const [transaction]: { id: string }[] = await runner.query(
      `INSERT INTO transactions
         (reference, idempotency_key, customer_id, product_id, quantity, unit_price_in_cents,
          base_fee_in_cents, delivery_fee_in_cents, total_in_cents, status,
          reservation_expires_at, request_fingerprint, payment_provider)
       VALUES ('PC-000001-3F9A1C', gen_random_uuid(), $1, $2, 2, 9000000, 300000, 800000,
               19100000, 'APPROVED', now(), repeat('a', 64), 'acquirer')
       RETURNING id`,
      [customer.id, productId],
    );
    await runner.query(
      `INSERT INTO assigned_copies (transaction_id, product_id, copy_number)
       VALUES ($1, $2, 4), ($1, $2, 5)`,
      [transaction.id, productId],
    );
    return { productId, transactionId: transaction.id };
  }

  it('moves every purchase into one item and points its copies at that item', async () => {
    const seeded = await seedOldPurchase();

    await migration.up(runner);

    const items: ItemRow[] = await runner.query(
      `SELECT id, transaction_id, product_id, quantity, unit_price_in_cents, subtotal_in_cents
       FROM transaction_items`,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      transaction_id: seeded.transactionId,
      product_id: seeded.productId,
      quantity: 2,
      unit_price_in_cents: '9000000',
      subtotal_in_cents: '18000000',
    });
    const [transaction]: { subtotal_in_cents: string }[] = await runner.query(
      `SELECT subtotal_in_cents FROM transactions`,
    );
    expect(transaction.subtotal_in_cents).toBe('18000000');
    const transactionColumns = await columnsOf(SCHEMA, 'transactions');
    expect(transactionColumns).toContain('subtotal_in_cents');
    expect(transactionColumns).not.toContain('product_id');
    expect(transactionColumns).not.toContain('quantity');
    expect(transactionColumns).not.toContain('unit_price_in_cents');
    const copies: { transaction_item_id: string; copy_number: number }[] = await runner.query(
      `SELECT transaction_item_id, copy_number FROM assigned_copies ORDER BY copy_number`,
    );
    expect(copies).toEqual([
      { transaction_item_id: items[0].id, copy_number: 4 },
      { transaction_item_id: items[0].id, copy_number: 5 },
    ]);
    expect(await columnsOf(SCHEMA, 'assigned_copies')).not.toContain('transaction_id');
    expect(await constraintsOf('transaction_items')).toEqual(
      expect.arrayContaining([
        'transaction_items_transaction_product_key',
        'transaction_items_quantity_check',
      ]),
    );
    expect(await constraintsOf('transactions')).not.toContain('transactions_quantity_check');
    expect(await constraintsOf('assigned_copies')).toContain('assigned_copies_pkey');
    expect(await indexesOf('transaction_items')).toContain('transaction_items_product_id_idx');
    expect(await indexesOf('assigned_copies')).toContain('assigned_copies_transaction_item_id_idx');
  });

  it('rejects a second item for the same work and a quantity outside 1 to 5', async () => {
    const seeded = await seedOldPurchase();
    await migration.up(runner);
    const insert = `INSERT INTO transaction_items
        (id, transaction_id, product_id, quantity, unit_price_in_cents, subtotal_in_cents, created_at)
      VALUES (gen_random_uuid(), $1, $2, $3, 9000000, 9000000, now())`;

    await expect(runner.query(insert, [seeded.transactionId, seeded.productId, 1])).rejects.toThrow(
      /transaction_items_transaction_product_key/,
    );
    const other = await insertProduct('grano-vueltiao');
    await expect(runner.query(insert, [seeded.transactionId, other, 6])).rejects.toThrow(
      /transaction_items_quantity_check/,
    );
  });

  it('down restores the single-work columns from the only item', async () => {
    const seeded = await seedOldPurchase();
    await migration.up(runner);

    await migration.down(runner);

    const [transaction] = await runner.query(
      `SELECT product_id, quantity, unit_price_in_cents FROM transactions`,
    );
    expect(transaction).toEqual({
      product_id: seeded.productId,
      quantity: 2,
      unit_price_in_cents: '9000000',
    });
    const copies = await runner.query(
      `SELECT transaction_id, copy_number FROM assigned_copies ORDER BY copy_number`,
    );
    expect(copies).toEqual([
      { transaction_id: seeded.transactionId, copy_number: 4 },
      { transaction_id: seeded.transactionId, copy_number: 5 },
    ]);
    expect(await columnsOf(SCHEMA, 'transactions')).not.toContain('subtotal_in_cents');
    expect(await columnsOf(SCHEMA, 'assigned_copies')).not.toContain('transaction_item_id');
    expect(await columnsOf(SCHEMA, 'transaction_items')).toEqual([]);
    expect(await constraintsOf('transactions')).toEqual(
      expect.arrayContaining(['transactions_quantity_check', 'transactions_product_id_fkey']),
    );
    expect(await constraintsOf('assigned_copies')).toContain('assigned_copies_transaction_id_fkey');
    expect(await indexesOf('transactions')).toContain('transactions_product_id_idx');
    expect(await indexesOf('assigned_copies')).not.toContain(
      'assigned_copies_transaction_item_id_idx',
    );
  });

  it('down refuses to run while a purchase has more than one item', async () => {
    const seeded = await seedOldPurchase();
    await migration.up(runner);
    const other = await insertProduct('grano-vueltiao');
    await runner.query(
      `INSERT INTO transaction_items
         (id, transaction_id, product_id, quantity, unit_price_in_cents, subtotal_in_cents, created_at)
       VALUES (gen_random_uuid(), $1, $2, 1, 9000000, 9000000, now())`,
      [seeded.transactionId, other],
    );

    await expect(migration.down(runner)).rejects.toThrow(/more than one item/);
  });

  it('leaves the shared test schema migrated to the latest version', async () => {
    expect(await columnsOf('public', 'transaction_items')).toEqual(
      expect.arrayContaining(['id', 'transaction_id', 'product_id', 'subtotal_in_cents']),
    );
    expect(await columnsOf('public', 'assigned_copies')).toContain('transaction_item_id');
    expect(await columnsOf('public', 'transactions')).not.toContain('product_id');
  });
});
