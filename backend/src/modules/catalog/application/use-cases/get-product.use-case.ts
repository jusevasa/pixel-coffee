import { Inject, Injectable } from '@nestjs/common';
import { GetProductPort } from '@/modules/catalog/application/ports/in/get-product.port';
import {
  PRODUCT_REPOSITORY,
  ProductRepository,
} from '@/modules/catalog/application/ports/out/product-repository.port';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

@Injectable()
export class GetProductUseCase implements GetProductPort {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(slug: string): Promise<Result<ProductRecord, AppError>> {
    const product = await this.products.findBySlug(slug);
    return product ? ok(product) : err(AppErrors.notFound('Product'));
  }
}
