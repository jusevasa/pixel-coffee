import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1797120000000 implements MigrationInterface {
  name = 'InitialSchema1797120000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS citext`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);
    await queryRunner.query(`CREATE SEQUENCE transaction_reference_seq START 1`);

    await queryRunner.query(`
      CREATE TABLE products (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        slug text NOT NULL,
        name text NOT NULL,
        description text NOT NULL,
        image_path text NOT NULL,
        price_in_cents bigint NOT NULL,
        edition_size integer NOT NULL,
        stock integer NOT NULL,
        next_copy_number integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT products_slug_key UNIQUE (slug),
        CONSTRAINT products_price_check CHECK (price_in_cents > 0),
        CONSTRAINT products_edition_size_check CHECK (edition_size > 0),
        CONSTRAINT products_stock_check CHECK (stock >= 0 AND stock <= edition_size),
        CONSTRAINT products_next_copy_number_check
          CHECK (next_copy_number BETWEEN 1 AND edition_size + 1)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE customers (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email citext NOT NULL,
        full_name text NOT NULL,
        phone text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT customers_email_key UNIQUE (email)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE transactions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        reference text NOT NULL,
        idempotency_key uuid NOT NULL,
        customer_id uuid NOT NULL REFERENCES customers (id),
        product_id uuid NOT NULL REFERENCES products (id),
        quantity integer NOT NULL,
        unit_price_in_cents bigint NOT NULL,
        base_fee_in_cents bigint NOT NULL,
        delivery_fee_in_cents bigint NOT NULL,
        total_in_cents bigint NOT NULL,
        currency char(3) NOT NULL DEFAULT 'COP',
        status text NOT NULL,
        reservation_expires_at timestamptz NOT NULL,
        request_fingerprint char(64) NOT NULL,
        needs_review boolean NOT NULL DEFAULT false,
        provider_transaction_id text,
        status_message text,
        card_brand text,
        card_last4 char(4),
        installments integer,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        finalized_at timestamptz,
        CONSTRAINT transactions_reference_key UNIQUE (reference),
        CONSTRAINT transactions_idempotency_key_key UNIQUE (idempotency_key),
        CONSTRAINT transactions_provider_transaction_id_key UNIQUE (provider_transaction_id),
        CONSTRAINT transactions_quantity_check CHECK (quantity BETWEEN 1 AND 5),
        CONSTRAINT transactions_installments_check
          CHECK (installments IS NULL OR installments BETWEEN 1 AND 36),
        CONSTRAINT transactions_status_check
          CHECK (status IN ('PENDING','APPROVED','DECLINED','VOIDED','ERROR','EXPIRED')),
        CONSTRAINT transactions_card_brand_check
          CHECK (card_brand IS NULL OR card_brand IN ('VISA','MASTERCARD'))
      )
    `);
    await queryRunner.query(
      `CREATE INDEX transactions_status_reservation_idx ON transactions (status, reservation_expires_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX transactions_customer_id_idx ON transactions (customer_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX transactions_product_id_idx ON transactions (product_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE deliveries (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        transaction_id uuid NOT NULL REFERENCES transactions (id),
        recipient_name text NOT NULL,
        phone text NOT NULL,
        city_code text NOT NULL,
        address_line text NOT NULL,
        address_detail text,
        fee_in_cents bigint NOT NULL,
        status text NOT NULL,
        cancel_reason text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT deliveries_transaction_id_key UNIQUE (transaction_id),
        CONSTRAINT deliveries_status_check CHECK (status IN ('PENDING','ASSIGNED','CANCELLED'))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE assigned_copies (
        transaction_id uuid NOT NULL REFERENCES transactions (id),
        product_id uuid NOT NULL REFERENCES products (id),
        copy_number integer NOT NULL,
        PRIMARY KEY (product_id, copy_number)
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE assigned_copies`);
    await queryRunner.query(`DROP TABLE deliveries`);
    await queryRunner.query(`DROP TABLE transactions`);
    await queryRunner.query(`DROP TABLE customers`);
    await queryRunner.query(`DROP TABLE products`);
    await queryRunner.query(`DROP SEQUENCE transaction_reference_seq`);
  }
}
