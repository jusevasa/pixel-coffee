import type { HomeQuery } from '@/domain/search/home-query.types';
import type { Product } from '@/services/types/product';

export interface SearchState {
  query: HomeQuery | null;
  results: Product[] | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
}

export function initialSearchState(): SearchState {
  return { query: null, results: null, status: 'idle', error: null };
}
