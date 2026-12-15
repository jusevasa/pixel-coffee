import { MigrationInterface, QueryRunner } from 'typeorm';

export class UnaccentExtension1797500000000 implements MigrationInterface {
  name = 'UnaccentExtension1797500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS unaccent`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP EXTENSION IF EXISTS unaccent`);
  }
}
