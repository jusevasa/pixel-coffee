import { Injectable } from '@nestjs/common';
import { ProductReader } from '@/modules/catalog/application/ports/out/readers/product.reader.port';
import { QuoteDto } from '@/modules/checkout/application/dtos/quote.dto';
import { QuoteTransactionPort } from '@/modules/checkout/application/ports/in/quote-transaction.port';
import { QuoteTransactionQuery } from '@/modules/checkout/application/queries/quote-transaction.query';
import { OrderItem } from '@/modules/checkout/domain/interfaces/order-item.interface';
import { parseCity } from '@/modules/checkout/domain/parsers/delivery.parsers';
import { parseItems } from '@/modules/checkout/domain/parsers/order.parsers';
import { sortByProduct, withPriceAndStock } from '@/modules/checkout/domain/services/order-items';
import { priceItems } from '@/modules/checkout/domain/services/pricing';
import { findShortages } from '@/modules/checkout/domain/services/stock-shortages';
import { AppErrors } from '@/shared/errors/app-errors';
import { City } from '@/shared/interfaces/city.interface';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { andThenAsync, err, ok, validateAll } from '@/shared/utils/result';

@Injectable()
export class QuoteTransactionUseCase implements QuoteTransactionPort {
  constructor(private readonly products: ProductReader) {}

  async execute(input: QuoteTransactionQuery): Promise<Result<QuoteDto, AppError>> {
    const valid = validateAll({
      items: parseItems(input.items),
      cityCode: parseCity(input.cityCode),
    });
    return andThenAsync(valid, ({ items, cityCode: city }) => this.quote(items, city));
  }

  private async quote(items: OrderItem[], city: City): Promise<Result<QuoteDto, AppError>> {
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
