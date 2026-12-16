import type { HomeQuery } from '@/domain/search/home-query.types';
import { PRICE_CAP_IN_CENTS } from '@/domain/search/search.constants';
import { t } from '@/i18n';

export type FilterChipId = 'all' | 'available' | 'low' | 'priceCap';

function chip(id: FilterChipId): { readonly id: FilterChipId; readonly label: string } {
  return {
    id,
    get label() {
      return t(`domain.chips.${id}`);
    },
  };
}

export const FILTER_CHIPS: readonly { readonly id: FilterChipId; readonly label: string }[] = [
  chip('all'),
  chip('available'),
  chip('low'),
  chip('priceCap'),
];

const ACTIVE: Readonly<Record<FilterChipId, (query: HomeQuery) => boolean>> = {
  all: (query) => query.availability === null && query.maxPriceInCents === null,
  available: (query) => query.availability === 'available',
  low: (query) => query.availability === 'low',
  priceCap: (query) => query.maxPriceInCents === PRICE_CAP_IN_CENTS,
};

const TOGGLE: Readonly<Record<FilterChipId, (query: HomeQuery) => HomeQuery>> = {
  all: (query) => ({ ...query, availability: null, maxPriceInCents: null }),
  available: (query) => ({
    ...query,
    availability: query.availability === 'available' ? null : 'available',
  }),
  low: (query) => ({ ...query, availability: query.availability === 'low' ? null : 'low' }),
  priceCap: (query) => ({
    ...query,
    maxPriceInCents: query.maxPriceInCents === PRICE_CAP_IN_CENTS ? null : PRICE_CAP_IN_CENTS,
  }),
};

export function isChipActive(id: FilterChipId, query: HomeQuery): boolean {
  return ACTIVE[id](query);
}

export function toggleChip(id: FilterChipId, query: HomeQuery): HomeQuery {
  return TOGGLE[id](query);
}
