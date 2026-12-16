import { Injectable } from '@nestjs/common';
import { ListProductsPort } from '@/modules/catalog/application/ports/in/list-products.port';
import { ProductReader } from '@/modules/catalog/application/ports/out/readers/product.reader.port';
import { ListProductsQuery } from '@/modules/catalog/application/queries/list-products.query';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { ok } from '@/shared/utils/result';

@Injectable()
export class ListProductsUseCase implements ListProductsPort {
  constructor(private readonly products: ProductReader) {}

  async execute(query: ListProductsQuery): Promise<Result<ProductRecord[], AppError>> {
    return ok(await this.products.findMatching(query.filters));
  }
}
