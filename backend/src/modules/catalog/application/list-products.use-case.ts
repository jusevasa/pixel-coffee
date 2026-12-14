import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../../shared/app-error';
import { Result, ok } from '../../../shared/result';
import { ProductRecord } from '../domain/product';
import { PRODUCT_REPOSITORY, ProductRepository } from './product-repository.port';

@Injectable()
export class ListProductsUseCase {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(): Promise<Result<ProductRecord[], AppError>> {
    return ok(await this.products.findAll());
  }
}
