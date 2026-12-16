import { ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import { DataSource, QueryRunner } from 'typeorm';
import { InitialSchema1797120000000 } from '@/database/migrations/1797120000000-InitialSchema';
import { NeutralPaymentGateway1797260000000 } from '@/database/migrations/1797260000000-NeutralPaymentGateway';

const SCHEMA = 'neutral_payment_gateway_migration';
const GATEWAY_ID = '1234-1797-1';

interface ColumnRow {
  column_name: string;
  column_default: string | null;
}

describe('NeutralPaymentGateway migration', () => {
  let owner: DataSource;
  let runner: QueryRunner;
  const migration = new NeutralPaymentGateway1797260000000();

  beforeAll(async () => {
    await resetTestDb();
    owner = await ownerTestDataSource();
    runner = owner.createQueryRunner();
    await runner.connect();
    await runner.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
    await runner.query(`CREATE SCHEMA ${SCHEMA}`);
    await runner.query(`SET search_path TO ${SCHEMA}, public`);
    await new InitialSchema1797120000000().up(runner);
  });

  afterAll(async () => {
    await runner.query('RESET search_path');
    await runner.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
    await runner.release();
    await owner.destroy();
  });

  const columnsOf = (schema: string): Promise<ColumnRow[]> =>
    runner.query(
      `SELECT column_name, column_default FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'transactions'`,
      [schema],
    );

  const uniqueConstraints = async (): Promise<string[]> => {
    const rows: { conname: string }[] = await runner.query(
      `SELECT conname FROM pg_constraint
       WHERE conrelid = 'transactions'::regclass AND contype = 'u'`,
    );
    return rows.map((row) => row.conname);
  };

  async function insertPendingTransaction(): Promise<void> {
    const [product]: { id: string }[] = await runner.query(
      `INSERT INTO products
         (slug, name, description, image_path, price_in_cents, edition_size, stock, next_copy_number)
       VALUES ('tinto-espacial', 'Tinto espacial', 'Una lámina', 'products/tinto.webp', 9000000, 10, 7, 4)
       RETURNING id`,
    );
    const [customer]: { id: string }[] = await runner.query(
      `INSERT INTO customers (email, full_name, phone)
       VALUES ('laura@correo.com', 'Laura Gómez', '3001234567') RETURNING id`,
    );
    await runner.query(
      `INSERT INTO transactions
         (reference, idempotency_key, customer_id, product_id, quantity, unit_price_in_cents,
          base_fee_in_cents, delivery_fee_in_cents, total_in_cents, status,
          reservation_expires_at, request_fingerprint, provider_transaction_id)
       VALUES ('PC-000001-3F9A1C', gen_random_uuid(), $1, $2, 1, 9000000, 300000, 800000,
               9300000, 'PENDING', now(), repeat('a', 64), $3)`,
      [customer.id, product.id, GATEWAY_ID],
    );
  }

  it('renames the gateway id column, tags old rows with acquirer, and down restores it', async () => {
    await insertPendingTransaction();

    await migration.up(runner);

    const [migrated] = await runner.query(
      `SELECT gateway_transaction_id, payment_provider FROM transactions`,
    );
    expect(migrated).toEqual({ gateway_transaction_id: GATEWAY_ID, payment_provider: 'acquirer' });
    expect(await uniqueConstraints()).toContain('transactions_gateway_transaction_id_key');
    expect(await uniqueConstraints()).not.toContain('transactions_provider_transaction_id_key');
    const provider = (await columnsOf(SCHEMA)).find((c) => c.column_name === 'payment_provider');
    expect(provider?.column_default).toBeNull();

    await migration.down(runner);

    const [reverted] = await runner.query(`SELECT provider_transaction_id FROM transactions`);
    expect(reverted).toEqual({ provider_transaction_id: GATEWAY_ID });
    expect(await uniqueConstraints()).toContain('transactions_provider_transaction_id_key');
    const names = (await columnsOf(SCHEMA)).map((c) => c.column_name);
    expect(names).not.toContain('payment_provider');
    expect(names).not.toContain('gateway_transaction_id');
  });

  it('leaves the shared test schema migrated to the latest version', async () => {
    const names = (await columnsOf('public')).map((c) => c.column_name);
    expect(names).toEqual(expect.arrayContaining(['gateway_transaction_id', 'payment_provider']));
    expect(names).not.toContain('provider_transaction_id');
  });
});
