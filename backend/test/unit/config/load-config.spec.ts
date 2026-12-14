import { loadConfig } from '@/config/load-config';

const base: NodeJS.ProcessEnv = {
  DB_USER: 'u',
  DB_PASSWORD: 'p',
  DB_NAME: 'n',
  WOMPI_PUBLIC_KEY: 'pub',
  WOMPI_PRIVATE_KEY: 'prv',
  WOMPI_INTEGRITY_SECRET: 'int',
  WOMPI_EVENTS_SECRET: 'evt',
};

describe('loadConfig', () => {
  it('rejects a missing WOMPI_PRIVATE_KEY with a clear message', () => {
    const env = { ...base };
    delete env.WOMPI_PRIVATE_KEY;
    expect(() => loadConfig(env)).toThrow(/WOMPI_PRIVATE_KEY/);
  });

  it('names every missing variable', () => {
    expect(() => loadConfig({})).toThrow(/DB_USER[\s\S]*WOMPI_EVENTS_SECRET/);
  });

  it('rejects invalid values', () => {
    expect(() => loadConfig({ ...base, PORT: 'abc' })).toThrow(/PORT/);
    expect(() => loadConfig({ ...base, SERVE_MEDIA: 'maybe' })).toThrow(/SERVE_MEDIA/);
    expect(() => loadConfig({ ...base, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  it('parses booleans and defaults', () => {
    const config = loadConfig({ ...base, SERVE_MEDIA: 'true' });
    expect(config.serveMedia).toBe(true);
    expect(config.port).toBe(3000);
    expect(config.mediaBaseUrl).toBe('/media');
    expect(config.db).toEqual({
      host: 'localhost',
      port: 5433,
      user: 'u',
      password: 'p',
      name: 'n',
      ssl: false,
      sslCaPath: null,
    });
    expect(config.nodeEnv).toBe('development');
    expect(config.trustProxy).toBe(false);
    expect(config.reconciliationEnabled).toBe(true);
    expect(config.serveMedia).toBe(true);
  });

  it('disables reconciliation by default under test', () => {
    expect(loadConfig({ ...base, NODE_ENV: 'test' }).reconciliationEnabled).toBe(false);
    expect(
      loadConfig({ ...base, NODE_ENV: 'test', RECONCILIATION_ENABLED: 'true' })
        .reconciliationEnabled,
    ).toBe(true);
  });

  it('rejects an unknown PAYMENT_PROVIDER', () => {
    expect(() => loadConfig({ ...base, PAYMENT_PROVIDER: 'paypal' })).toThrow(
      'PAYMENT_PROVIDER debe ser uno de: wompi',
    );
  });

  it('defaults PAYMENT_PROVIDER to wompi', () => {
    expect(loadConfig(base).paymentProvider).toBe('wompi');
    expect(loadConfig({ ...base, PAYMENT_PROVIDER: 'wompi' }).paymentProvider).toBe('wompi');
  });

  it('treats an empty ORIGIN_VERIFY_SECRET as absent', () => {
    expect(loadConfig({ ...base, ORIGIN_VERIFY_SECRET: '' }).originVerifySecret).toBeNull();
    expect(loadConfig(base).originVerifySecret).toBeNull();
    expect(loadConfig({ ...base, ORIGIN_VERIFY_SECRET: 's3' }).originVerifySecret).toBe('s3');
  });
});
