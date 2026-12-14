import { describe, expect, it } from 'vitest';
import { loadConfig } from './config';

describe('loadConfig', () => {
  it('uses defaults for the api and wompi urls', () => {
    expect(loadConfig({ VITE_WOMPI_PUBLIC_KEY: 'pub_test_x' })).toEqual({
      apiBaseUrl: '/api/v1',
      wompiApiUrl: 'https://api-sandbox.co.uat.wompi.dev/v1',
      wompiPublicKey: 'pub_test_x',
    });
  });

  it('strips trailing slashes from configured urls', () => {
    expect(
      loadConfig({
        VITE_API_BASE_URL: '/api/v1/',
        VITE_WOMPI_API_URL: 'https://w.example/v1//',
        VITE_WOMPI_PUBLIC_KEY: 'k',
      }).wompiApiUrl,
    ).toBe('https://w.example/v1');
  });

  it('throws when the public key is missing', () => {
    expect(() => loadConfig({})).toThrow('VITE_WOMPI_PUBLIC_KEY');
  });

  it('rejects a private key by mistake', () => {
    expect(() => loadConfig({ VITE_WOMPI_PUBLIC_KEY: 'prv_test_x' })).toThrow();
  });
});
