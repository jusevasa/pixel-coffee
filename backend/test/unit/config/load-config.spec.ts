import { loadConfig } from '@/config/load-config';

const base: NodeJS.ProcessEnv = {
  DB_USER: 'u',
  DB_PASSWORD: 'p',
  DB_NAME: 'n',
  ACQUIRER_API_URL: 'https://sandbox.gateway.example/v1',
  ACQUIRER_PUBLIC_KEY: 'pub',
  ACQUIRER_PRIVATE_KEY: 'prv',
  ACQUIRER_INTEGRITY_SECRET: 'int',
  ACQUIRER_EVENTS_SECRET: 'evt',
  ORDER_TOKEN_SECRET: 'order-token-secret-for-unit-tests-0001',
};

describe('loadConfig', () => {
  it('rejects a missing ACQUIRER_PRIVATE_KEY with a clear message', () => {
    const env = { ...base };
    delete env.ACQUIRER_PRIVATE_KEY;
    expect(() => loadConfig(env)).toThrow(/ACQUIRER_PRIVATE_KEY/);
  });

  it('requires the gateway API URL', () => {
    const env = { ...base };
    delete env.ACQUIRER_API_URL;
    expect(() => loadConfig(env)).toThrow(/ACQUIRER_API_URL/);
  });

  it('names the gateway from ACQUIRER_DISPLAY_NAME and falls back to a generic name', () => {
    expect(loadConfig(base).acquirer.displayName).toBe('la pasarela de pago');
    expect(loadConfig({ ...base, ACQUIRER_DISPLAY_NAME: 'Mi Pasarela' }).acquirer.displayName).toBe(
      'Mi Pasarela',
    );
  });

  it('requires an order token secret of at least 32 characters', () => {
    const env = { ...base };
    delete env.ORDER_TOKEN_SECRET;
    expect(() => loadConfig(env)).toThrow(/ORDER_TOKEN_SECRET es obligatoria/);
    expect(() => loadConfig({ ...base, ORDER_TOKEN_SECRET: 'corto' })).toThrow(
      /ORDER_TOKEN_SECRET debe tener al menos 32 caracteres/,
    );
  });

  it('names every missing variable', () => {
    expect(() => loadConfig({})).toThrow(/DB_USER[\s\S]*ACQUIRER_EVENTS_SECRET/);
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
      'PAYMENT_PROVIDER debe ser uno de: acquirer',
    );
  });

  it('defaults PAYMENT_PROVIDER to acquirer', () => {
    expect(loadConfig(base).paymentProvider).toBe('acquirer');
    expect(loadConfig({ ...base, PAYMENT_PROVIDER: 'acquirer' }).paymentProvider).toBe('acquirer');
  });

  it('treats an empty ORIGIN_VERIFY_SECRET as absent', () => {
    expect(loadConfig({ ...base, ORIGIN_VERIFY_SECRET: '' }).originVerifySecret).toBeNull();
    expect(loadConfig(base).originVerifySecret).toBeNull();
    expect(loadConfig({ ...base, ORIGIN_VERIFY_SECRET: 's3' }).originVerifySecret).toBe('s3');
  });
});
