import { Injectable } from '@nestjs/common';
import { Quote } from '@/modules/checkout/application/ports/in/quote';
import { QuoteResponseDto } from '@/modules/checkout/presentation/dto/quote.response.dto';

@Injectable()
export class QuoteMapper {
  toResponse(quote: Quote): QuoteResponseDto {
    const [item] = quote.items;
    return {
      productId: item.productId,
      quantity: item.quantity,
      cityCode: quote.city.code,
      cityName: quote.city.name,
      unitPriceInCents: item.unitPriceInCents,
      subtotalInCents: quote.subtotalInCents,
      baseFeeInCents: quote.baseFeeInCents,
      deliveryFeeInCents: quote.deliveryFeeInCents,
      totalInCents: quote.totalInCents,
      currency: 'COP',
      available: quote.available,
    };
  }
}
