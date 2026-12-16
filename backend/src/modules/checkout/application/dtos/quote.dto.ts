import { QuotedItemDto } from '@/modules/checkout/application/dtos/quoted-item.dto';
import { OrderAmounts } from '@/modules/checkout/domain/interfaces/order-amounts.interface';
import { City } from '@/shared/interfaces/city.interface';

export interface QuoteDto extends OrderAmounts {
  items: QuotedItemDto[];
  city: City;
  currency: 'COP';
}
