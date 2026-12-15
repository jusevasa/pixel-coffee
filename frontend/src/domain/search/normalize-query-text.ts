import { MAX_QUERY_LENGTH } from '@/domain/search/search.constants';

const TRAILING_HIGH_SURROGATE = /[\uD800-\uDBFF]$/;

export function normalizeQueryText(text: string): string {
  return text.trim().slice(0, MAX_QUERY_LENGTH).replace(TRAILING_HIGH_SURROGATE, '').trim();
}
