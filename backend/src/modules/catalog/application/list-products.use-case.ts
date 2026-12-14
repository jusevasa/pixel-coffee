import { Inject, Injectable } from '@nestjs/common';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { AppError } from '@/shared/app-error.types';
import { ok } from '@/shared/result';
import { Result } from '@/shared/result.types';
import { PRODUCT_REPOSITORY, ProductRepository } from './product-repository.port';

@Injectable()
export class ListProductsUseCase {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(): Promise<Result<ProductRecord[], AppError>> {
    return ok(await this.products.findAll());
  }
}
