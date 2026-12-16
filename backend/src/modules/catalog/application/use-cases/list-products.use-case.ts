import { Inject, Injectable } from '@nestjs/common';
import { ListProductsPort } from '@/modules/catalog/application/ports/in/list-products.port';
import {
  PRODUCT_REPOSITORY,
  ProductRepository,
} from '@/modules/catalog/application/ports/out/product-repository.port';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { ProductFilters } from '@/modules/catalog/domain/product-filters';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { ok } from '@/shared/utils/result';

@Injectable()
export class ListProductsUseCase implements ListProductsPort {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(filters: ProductFilters): Promise<Result<ProductRecord[], AppError>> {
    return ok(await this.products.findMatching(filters));
  }
}
