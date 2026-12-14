import { Inject, Injectable } from '@nestjs/common';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';
import { PRODUCT_REPOSITORY, ProductRepository } from './product-repository.port';

@Injectable()
export class GetProductUseCase {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(slug: string): Promise<Result<ProductRecord, AppError>> {
    const product = await this.products.findBySlug(slug);
    return product ? ok(product) : err(AppErrors.notFound('Product'));
  }
}
