import { vi } from 'vitest';
import type { CardTokenizer } from '@/services/payments/card-tokenizer.interface';

export function fakeTokenizer(overrides: Partial<CardTokenizer> = {}): CardTokenizer {
  return {
    tokenize: vi.fn().mockResolvedValue({ token: 'tok_1', brand: 'VISA', lastFour: '4242' }),
    ...overrides,
  };
}
