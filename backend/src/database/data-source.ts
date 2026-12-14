import { DataSource } from 'typeorm';
import { loadDotEnv } from '@/config/load-dot-env';
import { migrationDataSourceOptions } from './migration-options';

loadDotEnv();

export default new DataSource(migrationDataSourceOptions(process.env));
