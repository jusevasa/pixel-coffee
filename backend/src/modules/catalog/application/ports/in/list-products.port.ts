import { ListProductsQuery } from '@/modules/catalog/application/queries/list-products.query';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class ListProductsPort extends UseCase<
  ListProductsQuery,
  Result<ProductRecord[], AppError>
> {}
