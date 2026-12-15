import type { LocationQuery, RouteLocationRaw, RouteRecordNameGeneric } from 'vue-router';
import { EMPTY_HOME_QUERY, parseHomeQuery, toLocationQuery } from '@/domain/search/home-query';
import { MAX_QUERY_LENGTH } from '@/domain/search/search.constants';

interface SearchLocation {
  to: RouteLocationRaw;
  replace: boolean;
}

const COLLECTION_ROUTE = 'collection';

export function searchLocation(
  routeName: RouteRecordNameGeneric | undefined,
  current: LocationQuery,
  text: string,
): SearchLocation | null {
  const q = text.trim().slice(0, MAX_QUERY_LENGTH).trim();
  if (routeName === COLLECTION_ROUTE) {
    const query = toLocationQuery({ ...parseHomeQuery(current), q });
    return { to: { name: COLLECTION_ROUTE, query }, replace: true };
  }
  if (!q) return null;
  const query = toLocationQuery({ ...EMPTY_HOME_QUERY, q });
  return { to: { name: COLLECTION_ROUTE, query }, replace: false };
}
