import { ProductAvailability } from '@/modules/catalog/domain/product-availability.constants';

export interface ProductFilters {
  text?: string;
  availability?: ProductAvailability;
  maxPriceInCents?: number;
}
