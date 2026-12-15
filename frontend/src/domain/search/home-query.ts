import type { LocationQuery } from 'vue-router';
import type { HomeQuery } from '@/domain/search/home-query.types';
import {
  PRODUCT_AVAILABILITIES,
  type ProductAvailability,
} from '@/domain/search/product-availability';
import { MAX_QUERY_LENGTH } from '@/domain/search/search.constants';
import type { ProductFilters } from '@/services/types/product-filters';

export const EMPTY_HOME_QUERY: HomeQuery = { q: '', availability: null, maxPriceInCents: null };

const POSITIVE_INTEGER = /^[1-9]\d*$/;

function firstValue(value: LocationQuery[string] | undefined): string {
  const first = Array.isArray(value) ? value[0] : value;
  return first ?? '';
}

function parseAvailability(raw: string): ProductAvailability | null {
  return PRODUCT_AVAILABILITIES.find((item) => item === raw) ?? null;
}

function parsePrice(raw: string): number | null {
  if (!POSITIVE_INTEGER.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

export function parseHomeQuery(query: LocationQuery): HomeQuery {
  return {
    q: firstValue(query.q).trim().slice(0, MAX_QUERY_LENGTH).trim(),
    availability: parseAvailability(firstValue(query.availability)),
    maxPriceInCents: parsePrice(firstValue(query.maxPriceInCents)),
  };
}

export function toLocationQuery(query: HomeQuery): LocationQuery {
  const result: LocationQuery = {};
  if (query.q) result.q = query.q;
  if (query.availability) result.availability = query.availability;
  if (query.maxPriceInCents !== null) result.maxPriceInCents = String(query.maxPriceInCents);
  return result;
}

export function isFiltered(query: HomeQuery): boolean {
  return query.q !== '' || query.availability !== null || query.maxPriceInCents !== null;
}

export function toProductFilters(query: HomeQuery): ProductFilters {
  const filters: ProductFilters = {};
  if (query.q) filters.q = query.q;
  if (query.availability) filters.availability = query.availability;
  if (query.maxPriceInCents !== null) filters.maxPriceInCents = query.maxPriceInCents;
  return filters;
}
