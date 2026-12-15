import { MigrationInterface, QueryRunner } from 'typeorm';

export class TransactionItems1797400000000 implements MigrationInterface {
  name = 'TransactionItems1797400000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE transaction_items (
        id uuid PRIMARY KEY,
        transaction_id uuid NOT NULL REFERENCES transactions (id),
        product_id uuid NOT NULL REFERENCES products (id),
        quantity integer NOT NULL,
        unit_price_in_cents bigint NOT NULL,
        subtotal_in_cents bigint NOT NULL,
        created_at timestamptz NOT NULL,
        CONSTRAINT transaction_items_transaction_product_key UNIQUE (transaction_id, product_id),
        CONSTRAINT transaction_items_quantity_check CHECK (quantity BETWEEN 1 AND 5)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX transaction_items_product_id_idx ON transaction_items (product_id)`,
    );
    await queryRunner.query(`
      INSERT INTO transaction_items
        (id, transaction_id, product_id, quantity, unit_price_in_cents, subtotal_in_cents, created_at)
      SELECT gen_random_uuid(), id, product_id, quantity, unit_price_in_cents,
             unit_price_in_cents * quantity, created_at
      FROM transactions
    `);

    await queryRunner.query(`ALTER TABLE transactions ADD COLUMN subtotal_in_cents bigint`);
    await queryRunner.query(
      `UPDATE transactions SET subtotal_in_cents = unit_price_in_cents * quantity`,
    );
    await queryRunner.query(`ALTER TABLE transactions ALTER COLUMN subtotal_in_cents SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE transactions DROP CONSTRAINT transactions_quantity_check`);
    await queryRunner.query(`
      ALTER TABLE transactions
        DROP COLUMN product_id,
        DROP COLUMN quantity,
        DROP COLUMN unit_price_in_cents
    `);

    await queryRunner.query(
      `ALTER TABLE assigned_copies ADD COLUMN transaction_item_id uuid REFERENCES transaction_items (id)`,
    );
    await queryRunner.query(`
      UPDATE assigned_copies c SET transaction_item_id = i.id
      FROM transaction_items i
      WHERE i.transaction_id = c.transaction_id AND i.product_id = c.product_id
    `);
    await queryRunner.query(
      `ALTER TABLE assigned_copies ALTER COLUMN transaction_item_id SET NOT NULL`,
    );
    await queryRunner.query(`ALTER TABLE assigned_copies DROP COLUMN transaction_id`);
    await queryRunner.query(
      `CREATE INDEX assigned_copies_transaction_item_id_idx ON assigned_copies (transaction_item_id)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM transaction_items GROUP BY transaction_id HAVING count(*) > 1
        ) THEN
          RAISE EXCEPTION 'TransactionItems down: a transaction has more than one item';
        END IF;
      END
      $$
    `);

    await queryRunner.query(`
      ALTER TABLE assigned_copies ADD COLUMN transaction_id uuid REFERENCES transactions (id)
    `);
    await queryRunner.query(`
      UPDATE assigned_copies c SET transaction_id = i.transaction_id
      FROM transaction_items i
      WHERE i.id = c.transaction_item_id
    `);
    await queryRunner.query(`ALTER TABLE assigned_copies ALTER COLUMN transaction_id SET NOT NULL`);
    await queryRunner.query(`DROP INDEX assigned_copies_transaction_item_id_idx`);
    await queryRunner.query(`ALTER TABLE assigned_copies DROP COLUMN transaction_item_id`);

    await queryRunner.query(`
      ALTER TABLE transactions
        ADD COLUMN product_id uuid REFERENCES products (id),
        ADD COLUMN quantity integer,
        ADD COLUMN unit_price_in_cents bigint
    `);
    await queryRunner.query(`
      UPDATE transactions t
      SET product_id = i.product_id, quantity = i.quantity, unit_price_in_cents = i.unit_price_in_cents
      FROM transaction_items i
      WHERE i.transaction_id = t.id
    `);
    await queryRunner.query(`
      ALTER TABLE transactions
        ALTER COLUMN product_id SET NOT NULL,
        ALTER COLUMN quantity SET NOT NULL,
        ALTER COLUMN unit_price_in_cents SET NOT NULL,
        ADD CONSTRAINT transactions_quantity_check CHECK (quantity BETWEEN 1 AND 5),
        DROP COLUMN subtotal_in_cents
    `);
    await queryRunner.query(
      `CREATE INDEX transactions_product_id_idx ON transactions (product_id)`,
    );

    await queryRunner.query(`DROP INDEX transaction_items_product_id_idx`);
    await queryRunner.query(`DROP TABLE transaction_items`);
  }
}
