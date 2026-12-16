import { ProductAvailability } from '@/modules/catalog/domain/enums/product-availability.enum';

export interface ProductFilters {
  text?: string;
  availability?: ProductAvailability;
  maxPriceInCents?: number;
}
