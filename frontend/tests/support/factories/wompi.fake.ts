import { vi } from 'vitest';
import type { WompiClient } from '@/services/wompi/wompi-client.interface';

export function fakeWompi(overrides: Partial<WompiClient> = {}): WompiClient {
  return {
    tokenizeCard: vi.fn().mockResolvedValue({ token: 'tok_1', brand: 'VISA', lastFour: '4242' }),
    ...overrides,
  };
}
