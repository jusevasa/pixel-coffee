import { Inject, Injectable } from '@nestjs/common';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { AppError, AppErrors } from '@/shared/app-error';
import { err, ok, Result } from '@/shared/result';
import { PRODUCT_REPOSITORY, ProductRepository } from './product-repository.port';

@Injectable()
export class GetProductUseCase {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(slug: string): Promise<Result<ProductRecord, AppError>> {
    const product = await this.products.findBySlug(slug);
    return product ? ok(product) : err(AppErrors.notFound('Product'));
  }
}
