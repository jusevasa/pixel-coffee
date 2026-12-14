import { describe, expect, it } from 'vitest';
import { loadConfig } from '@/config';

describe('loadConfig', () => {
  it('uses the default api base url', () => {
    expect(loadConfig({})).toEqual({ apiBaseUrl: '/api/v1' });
  });

  it('strips trailing slashes from the configured url', () => {
    expect(loadConfig({ VITE_API_BASE_URL: '/api/v1/' }).apiBaseUrl).toBe('/api/v1');
  });
});
