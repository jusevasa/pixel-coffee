import { Injectable } from '@nestjs/common';
import { Quote } from '@/modules/checkout/application/ports/in/quote';
import { QuoteResponseDto } from '@/modules/checkout/presentation/dto/quote.response.dto';

@Injectable()
export class QuoteMapper {
  toResponse(quote: Quote): QuoteResponseDto {
    return {
      items: quote.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPriceInCents: item.unitPriceInCents,
        subtotalInCents: item.subtotalInCents,
        available: item.available,
      })),
      cityCode: quote.city.code,
      cityName: quote.city.name,
      subtotalInCents: quote.subtotalInCents,
      baseFeeInCents: quote.baseFeeInCents,
      deliveryFeeInCents: quote.deliveryFeeInCents,
      totalInCents: quote.totalInCents,
      currency: 'COP',
    };
  }
}
