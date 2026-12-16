import { MigrationInterface, QueryRunner } from 'typeorm';

const PROVIDER = 'acquirer';

export class RenamePaymentProvider1797700000000 implements MigrationInterface {
  name = 'RenamePaymentProvider1797700000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE transactions SET payment_provider = $1 WHERE payment_provider <> $1`,
      [PROVIDER],
    );
  }

  async down(): Promise<void> {
    return;
  }
}
