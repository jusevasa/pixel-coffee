import { expect, it } from 'vitest';
import { emptyResultsMessage } from '@/domain/search/empty-results';

it('quotes the search text', () => {
  expect(emptyResultsMessage('zzz')).toBe('No encontramos obras con «zzz»');
});

it('talks about filters when there is no text', () => {
  expect(emptyResultsMessage('')).toBe('No hay obras con estos filtros');
});
