import { join } from 'node:path';
import type { MixedList } from 'typeorm';
import { DataSource, EntitySchema } from 'typeorm';
import { migrationDataSourceOptions } from '@/database/migration-options';

function ownerDataSource(): DataSource {
  return new DataSource({
    ...migrationDataSourceOptions(process.env),
    migrations: [join(__dirname, '..', '..', 'src', 'database', 'migrations', '*.ts')],
  });
}

export async function resetTestDb(): Promise<void> {
  const ds = ownerDataSource();
  await ds.initialize();
  try {
    await ds.runMigrations();
    await ds.query(
      'TRUNCATE assigned_copies, transaction_items, deliveries, transactions, customers, products RESTART IDENTITY CASCADE',
    );
    await ds.query('ALTER SEQUENCE transaction_reference_seq RESTART WITH 1');
  } finally {
    await ds.destroy();
  }
}

export async function ownerTestDataSource(): Promise<DataSource> {
  const ds = ownerDataSource();
  await ds.initialize();
  return ds;
}

export async function appDataSource(
  entities: MixedList<string | EntitySchema | (new () => object)> = [],
): Promise<DataSource> {
  const ds = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    entities,
  });
  await ds.initialize();
  return ds;
}

export function selectRows<T>(ds: DataSource, sql: string, params: unknown[] = []): Promise<T[]> {
  return ds.query<T[]>(sql, params);
}
