import { MigrationInterface, QueryRunner } from 'typeorm';

export class NeutralPaymentGateway1797260000000 implements MigrationInterface {
  name = 'NeutralPaymentGateway1797260000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE transactions RENAME COLUMN provider_transaction_id TO gateway_transaction_id`,
    );
    await queryRunner.query(
      `ALTER TABLE transactions RENAME CONSTRAINT transactions_provider_transaction_id_key TO transactions_gateway_transaction_id_key`,
    );
    await queryRunner.query(
      `ALTER TABLE transactions ADD COLUMN payment_provider text NOT NULL DEFAULT 'acquirer'`,
    );
    await queryRunner.query(`ALTER TABLE transactions ALTER COLUMN payment_provider DROP DEFAULT`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE transactions DROP COLUMN payment_provider`);
    await queryRunner.query(
      `ALTER TABLE transactions RENAME CONSTRAINT transactions_gateway_transaction_id_key TO transactions_provider_transaction_id_key`,
    );
    await queryRunner.query(
      `ALTER TABLE transactions RENAME COLUMN gateway_transaction_id TO provider_transaction_id`,
    );
  }
}
