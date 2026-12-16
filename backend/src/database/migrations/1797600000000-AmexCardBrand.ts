import { MigrationInterface, QueryRunner } from 'typeorm';

export class AmexCardBrand1797600000000 implements MigrationInterface {
  name = 'AmexCardBrand1797600000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_card_brand_check`,
    );
    await queryRunner.query(
      `ALTER TABLE transactions ADD CONSTRAINT transactions_card_brand_check CHECK (card_brand IS NULL OR card_brand IN ('VISA','MASTERCARD','AMEX'))`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_card_brand_check`,
    );
    await queryRunner.query(
      `ALTER TABLE transactions ADD CONSTRAINT transactions_card_brand_check CHECK (card_brand IS NULL OR card_brand IN ('VISA','MASTERCARD')) NOT VALID`,
    );
  }
}
