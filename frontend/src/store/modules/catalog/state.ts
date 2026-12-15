import type { DeliveryOptions } from '@/services/types/delivery';
import type { Product } from '@/services/types/product';

export type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CatalogState {
  products: Product[];
  listed: boolean;
  current: Product | null;
  delivery: DeliveryOptions | null;
  status: CatalogStatus;
  error: string | null;
  notFound: boolean;
}

export function initialCatalogState(): CatalogState {
  return {
    products: [],
    listed: false,
    current: null,
    delivery: null,
    status: 'idle',
    error: null,
    notFound: false,
  };
}
