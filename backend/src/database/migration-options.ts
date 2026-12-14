import { join } from 'node:path';
import { DataSourceOptions } from 'typeorm';
import { dbSslOptions, readDbSsl } from '../config/db-ssl';

export function migrationDataSourceOptions(env: NodeJS.ProcessEnv): DataSourceOptions {
  const { ssl, sslCaPath, problems } = readDbSsl(env);
  if (problems.length > 0) throw new Error(problems.join('; '));
  return {
    type: 'postgres',
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 5433),
    username: env.DB_MIGRATION_USER,
    password: env.DB_MIGRATION_PASSWORD,
    database: env.DB_NAME,
    ssl: dbSslOptions(ssl, sslCaPath),
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
  };
}
