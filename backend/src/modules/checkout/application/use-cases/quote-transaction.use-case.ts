import { Inject, Injectable } from '@nestjs/common';
import {
  PRODUCT_REPOSITORY,
  ProductRepository,
} from '@/modules/catalog/application/ports/out/product-repository.port';
import { Quote } from '@/modules/checkout/application/ports/in/quote';
import { QuoteInput } from '@/modules/checkout/application/ports/in/quote-input';
import { QuoteTransactionPort } from '@/modules/checkout/application/ports/in/quote-transaction.port';
import { City } from '@/modules/checkout/domain/city.types';
import { sortByProduct, withPriceAndStock } from '@/modules/checkout/domain/order-items';
import { parseCity } from '@/modules/checkout/domain/parsers/delivery.parsers';
import { parseItems } from '@/modules/checkout/domain/parsers/order.parsers';
import { priceItems } from '@/modules/checkout/domain/pricing';
import { OrderItem } from '@/modules/checkout/domain/records/order-item';
import { findShortages } from '@/modules/checkout/domain/stock-shortages';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { andThenAsync, err, ok, validateAll } from '@/shared/result';
import { Result } from '@/shared/result.types';

@Injectable()
export class QuoteTransactionUseCase implements QuoteTransactionPort {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(input: QuoteInput): Promise<Result<Quote, AppError>> {
    const valid = validateAll({
      items: parseItems(input.items),
      cityCode: parseCity(input.cityCode),
    });
    return andThenAsync(valid, ({ items, cityCode: city }) => this.quote(items, city));
  }

  private async quote(items: OrderItem[], city: City): Promise<Result<Quote, AppError>> {
    const products = await this.products.findByIds(items.map((item) => item.productId));
    const lines = withPriceAndStock(sortByProduct(items), products);
    if (lines.length < items.length) return err(AppErrors.notFound('Product'));
    const stockById = new Map(lines.map((line) => [line.productId, line.available]));
    const shortages = findShortages(lines, stockById);
    if (shortages.length > 0) return err(AppErrors.outOfStock(shortages));
    const priced = priceItems({ items: lines, city });
    return ok({
      ...priced.amounts,
      items: priced.items.map((item, index) => ({ ...item, available: lines[index].available })),
      city,
      currency: 'COP',
    });
  }
}
