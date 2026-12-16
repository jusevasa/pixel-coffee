import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dbSslOptions } from '@/config/db-ssl';
import { loadConfig } from '@/config/load-config';
import { migrationDataSourceOptions } from '@/database/migration-options';

const base = {
  DB_USER: 'u',
  DB_PASSWORD: 'p',
  DB_NAME: 'n',
  DB_MIGRATION_USER: 'm',
  DB_MIGRATION_PASSWORD: 'mp',
  ACQUIRER_API_URL: 'https://sandbox.gateway.example/v1',
  ACQUIRER_PUBLIC_KEY: 'a',
  ACQUIRER_PRIVATE_KEY: 'b',
  ACQUIRER_INTEGRITY_SECRET: 'c',
  ACQUIRER_EVENTS_SECRET: 'd',
  ORDER_TOKEN_SECRET: 'order-token-secret-for-unit-tests-0001',
};

function appSsl(env: NodeJS.ProcessEnv): unknown {
  const { db } = loadConfig(env);
  return dbSslOptions(db.ssl, db.sslCaPath);
}

function migrationSsl(env: NodeJS.ProcessEnv): unknown {
  return (migrationDataSourceOptions(env) as { ssl: unknown }).ssl;
}

describe('db ssl', () => {
  let dir: string;
  let caFile: string;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'pixel-ca-'));
    caFile = join(dir, 'ca.pem');
    writeFileSync(caFile, 'PEM-CONTENTS');
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('gives no ssl when DB_SSL is false', () => {
    expect(appSsl({ ...base, DB_SSL: 'false' })).toBe(false);
    expect(appSsl({ ...base })).toBe(false);
  });

  it('verifies the certificate when DB_SSL is true without a CA', () => {
    expect(appSsl({ ...base, DB_SSL: 'true' })).toEqual({ rejectUnauthorized: true });
  });

  it('verifies the certificate and loads the CA file when a path is given', () => {
    expect(appSsl({ ...base, DB_SSL: 'true', DB_SSL_CA_PATH: caFile })).toEqual({
      rejectUnauthorized: true,
      ca: 'PEM-CONTENTS',
    });
  });

  it('treats an empty CA path as null', () => {
    expect(loadConfig({ ...base, DB_SSL_CA_PATH: '' }).db.sslCaPath).toBeNull();
  });

  it('rejects an invalid DB_SSL value in both the app and the migrations', () => {
    expect(() => loadConfig({ ...base, DB_SSL: '1' })).toThrow(/DB_SSL/);
    expect(() => migrationDataSourceOptions({ ...base, DB_SSL: '1' })).toThrow(/DB_SSL/);
  });

  it.each([
    ['false', false, false],
    ['true', false, false],
    ['true', true, false],
    ['true', true, true],
  ])('app and migrations agree with DB_SSL=%s, CA=%s, empty CA=%s', (flag, withCa, emptyCa) => {
    const env: NodeJS.ProcessEnv = { ...base, DB_SSL: flag };
    if (withCa) env.DB_SSL_CA_PATH = caFile;
    if (emptyCa) env.DB_SSL_CA_PATH = '';
    expect(migrationSsl(env)).toEqual(appSsl(env));
  });
});
