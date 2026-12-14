import { Injectable } from '@nestjs/common';
import { Quote } from '@/modules/checkout/application/ports/in/quote';
import { QuoteResponseDto } from '@/modules/checkout/presentation/dto/quote.response.dto';

@Injectable()
export class QuoteMapper {
  toResponse(quote: Quote): QuoteResponseDto {
    return {
      productId: quote.productId,
      quantity: quote.quantity,
      cityCode: quote.city.code,
      cityName: quote.city.name,
      unitPriceInCents: quote.unitPriceInCents,
      subtotalInCents: quote.subtotalInCents,
      baseFeeInCents: quote.baseFeeInCents,
      deliveryFeeInCents: quote.deliveryFeeInCents,
      totalInCents: quote.totalInCents,
      currency: 'COP',
      available: quote.available,
    };
  }
}
