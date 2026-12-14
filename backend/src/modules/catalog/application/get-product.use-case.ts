import { Inject, Injectable } from '@nestjs/common';
import { AppError, AppErrors } from '../../../shared/app-error';
import { Result, err, ok } from '../../../shared/result';
import { ProductRecord } from '../domain/product';
import { PRODUCT_REPOSITORY, ProductRepository } from './product-repository.port';

@Injectable()
export class GetProductUseCase {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(slug: string): Promise<Result<ProductRecord, AppError>> {
    const product = await this.products.findBySlug(slug);
    return product ? ok(product) : err(AppErrors.notFound('Product'));
  }
}
