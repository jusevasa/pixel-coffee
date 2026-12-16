import { Injectable } from '@nestjs/common';
import { GetProductPort } from '@/modules/catalog/application/ports/in/get-product.port';
import { ProductReader } from '@/modules/catalog/application/ports/out/readers/product.reader.port';
import { GetProductQuery } from '@/modules/catalog/application/queries/get-product.query';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

@Injectable()
export class GetProductUseCase implements GetProductPort {
  constructor(private readonly products: ProductReader) {}

  async execute(query: GetProductQuery): Promise<Result<ProductRecord, AppError>> {
    const product = await this.products.findBySlug(query.slug);
    return product ? ok(product) : err(AppErrors.notFound('Product'));
  }
}
