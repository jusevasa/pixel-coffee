import type { ProductAvailability } from '@/domain/search/product-availability';

export interface HomeQuery {
  q: string;
  availability: ProductAvailability | null;
  maxPriceInCents: number | null;
}
