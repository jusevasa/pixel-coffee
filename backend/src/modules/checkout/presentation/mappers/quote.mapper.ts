import { Injectable } from '@nestjs/common';
import { QuoteDto } from '@/modules/checkout/application/dtos/quote.dto';
import { QuoteResponseDto } from '@/modules/checkout/presentation/dtos/quote.response.dto';

@Injectable()
export class QuoteMapper {
  toResponse(quote: QuoteDto): QuoteResponseDto {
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
