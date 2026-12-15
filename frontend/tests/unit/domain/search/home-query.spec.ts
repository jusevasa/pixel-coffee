import { describe, expect, it } from 'vitest';
import {
  EMPTY_HOME_QUERY,
  isFiltered,
  parseHomeQuery,
  toLocationQuery,
  toProductFilters,
} from '@/domain/search/home-query';

describe('parseHomeQuery', () => {
  it('reads and trims every parameter', () => {
    expect(
      parseHomeQuery({ q: '  tinto ', availability: 'low', maxPriceInCents: '7000000' }),
    ).toEqual({ q: 'tinto', availability: 'low', maxPriceInCents: 7000000 });
  });

  it('ignores an unknown availability', () => {
    expect(parseHomeQuery({ availability: 'pronto' }).availability).toBeNull();
  });

  it.each(['abc', '-5', '0', '12.5', ''])('ignores the price %j', (value) => {
    expect(parseHomeQuery({ maxPriceInCents: value }).maxPriceInCents).toBeNull();
  });

  it('keeps the first value of a repeated parameter', () => {
    expect(parseHomeQuery({ q: ['moka', 'tinto'] }).q).toBe('moka');
  });

  it('cuts a long q to 60 characters', () => {
    expect(parseHomeQuery({ q: 'a'.repeat(80) }).q).toHaveLength(60);
  });

  it('drops half an emoji left by the cut', () => {
    expect(parseHomeQuery({ q: `${'a'.repeat(59)}😀` }).q).toBe('a'.repeat(59));
  });

  it('trims a space left at the cut', () => {
    expect(parseHomeQuery({ q: `${'a'.repeat(59)} b` }).q).toBe('a'.repeat(59));
  });

  it('answers the empty query for an empty location query', () => {
    expect(parseHomeQuery({})).toEqual(EMPTY_HOME_QUERY);
  });
});

describe('toLocationQuery', () => {
  it('omits empty values', () => {
    expect(toLocationQuery(EMPTY_HOME_QUERY)).toEqual({});
    expect(toLocationQuery({ q: 'gato', availability: null, maxPriceInCents: 7000000 })).toEqual({
      q: 'gato',
      maxPriceInCents: '7000000',
    });
  });

  it('round-trips with parseHomeQuery', () => {
    const query = { q: 'gato', availability: 'available' as const, maxPriceInCents: 7000000 };
    expect(parseHomeQuery(toLocationQuery(query))).toEqual(query);
  });
});

describe('isFiltered', () => {
  it('is false only for the empty query', () => {
    expect(isFiltered(EMPTY_HOME_QUERY)).toBe(false);
    expect(isFiltered({ ...EMPTY_HOME_QUERY, q: 'a' })).toBe(true);
    expect(isFiltered({ ...EMPTY_HOME_QUERY, availability: 'low' })).toBe(true);
    expect(isFiltered({ ...EMPTY_HOME_QUERY, maxPriceInCents: 1 })).toBe(true);
  });
});

describe('toProductFilters', () => {
  it('keeps only the values that are set', () => {
    expect(toProductFilters({ q: '', availability: 'low', maxPriceInCents: null })).toEqual({
      availability: 'low',
    });
  });
});
