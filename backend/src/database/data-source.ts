import { DataSource } from 'typeorm';
import { loadDotEnv } from '../config/env';
import { migrationDataSourceOptions } from './migration-options';

loadDotEnv();

export default new DataSource(migrationDataSourceOptions(process.env));
