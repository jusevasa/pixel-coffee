import { describe, expect, it } from 'vitest';
import { searchLocation } from '@/domain/search/search-location';

describe('searchLocation', () => {
  it('replaces the query on the collection keeping the text trimmed', () => {
    expect(searchLocation('collection', {}, '  tinto ')).toEqual({
      to: { name: 'collection', query: { q: 'tinto' } },
      replace: true,
    });
  });

  it('keeps the filters already in the URL on the collection', () => {
    expect(searchLocation('collection', { availability: 'low' }, 'gato')).toEqual({
      to: { name: 'collection', query: { q: 'gato', availability: 'low' } },
      replace: true,
    });
  });

  it('drops q when the text is blank on the collection', () => {
    expect(searchLocation('collection', { q: 'gato', availability: 'low' }, '   ')).toEqual({
      to: { name: 'collection', query: { availability: 'low' } },
      replace: true,
    });
  });

  it('cuts the text to 60 characters', () => {
    const result = searchLocation('collection', {}, 'a'.repeat(80));
    expect(result?.to).toEqual({ name: 'collection', query: { q: 'a'.repeat(60) } });
  });

  it('drops half an emoji left by the cut', () => {
    const result = searchLocation('collection', {}, `${'a'.repeat(59)}😀`);
    expect(result?.to).toEqual({ name: 'collection', query: { q: 'a'.repeat(59) } });
  });

  it('goes to the collection without filters from another page', () => {
    expect(searchLocation('product', { availability: 'low' }, 'gato')).toEqual({
      to: { name: 'collection', query: { q: 'gato' } },
      replace: false,
    });
  });

  it('does nothing with a blank text on another page', () => {
    expect(searchLocation('product', {}, '  ')).toBeNull();
    expect(searchLocation(undefined, {}, '')).toBeNull();
  });
});
