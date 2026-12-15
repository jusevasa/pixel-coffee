import { describe, expect, it } from 'vitest';
import { normalizeQueryText } from '@/domain/search/normalize-query-text';

describe('normalizeQueryText', () => {
  it('trims the text', () => {
    expect(normalizeQueryText('  tinto ')).toBe('tinto');
  });

  it('cuts the text to 60 characters', () => {
    expect(normalizeQueryText('a'.repeat(80))).toBe('a'.repeat(60));
  });

  it('trims again after the cut', () => {
    expect(normalizeQueryText(`${'a'.repeat(59)} b`)).toBe('a'.repeat(59));
  });

  it('drops half an emoji left by the cut', () => {
    expect(normalizeQueryText(`${'a'.repeat(59)}😀`)).toBe('a'.repeat(59));
  });

  it('keeps a whole emoji that fits', () => {
    expect(normalizeQueryText(`${'a'.repeat(58)}😀`)).toBe(`${'a'.repeat(58)}😀`);
  });
});
