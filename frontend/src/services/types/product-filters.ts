import type { ProductAvailability } from '@/domain/search/product-availability';

export interface ProductFilters {
  q?: string;
  availability?: ProductAvailability;
  maxPriceInCents?: number;
}
