import { Inject, Injectable } from '@nestjs/common';
import {
  PRODUCT_REPOSITORY,
  ProductRepository,
} from '@/modules/catalog/application/ports/out/product-repository.port';
import { OrderAmounts, priceOrder } from '@/modules/checkout/domain/pricing';
import { City, parseCity, parseQuantity } from '@/modules/checkout/domain/values';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { andThen, andThenAsync, err, ok, validateAll } from '@/shared/result';
import { Result } from '@/shared/result.types';

export interface QuoteInput {
  productId: string;
  quantity: number;
  cityCode: string;
}

export interface Quote extends OrderAmounts {
  productId: string;
  quantity: number;
  city: City;
  currency: 'COP';
  available: number;
}

@Injectable()
export class QuoteTransactionUseCase {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(input: QuoteInput): Promise<Result<Quote, AppError>> {
    const valid = validateAll({
      quantity: parseQuantity(input.quantity),
      cityCode: parseCity(input.cityCode),
    });
    return andThenAsync(valid, async ({ quantity, cityCode: city }) => {
      const product = await this.products.findById(input.productId);
      if (!product) return err(AppErrors.notFound('Product'));
      return andThen(
        product.stock < quantity ? err(AppErrors.outOfStock()) : ok(product),
        (available) =>
          ok({
            ...priceOrder({ unitPriceInCents: available.priceInCents, quantity, city }),
            productId: available.id,
            quantity,
            city,
            currency: 'COP' as const,
            available: available.stock,
          }),
      );
    });
  }
}
