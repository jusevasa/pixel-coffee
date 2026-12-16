import { ProductRecord } from '@/modules/catalog/domain/product';
import { ProductFilters } from '@/modules/catalog/domain/product-filters';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface ListProductsPort
  extends UseCase<ProductFilters, Result<ProductRecord[], AppError>> {}

export const LIST_PRODUCTS_PORT = Symbol('LIST_PRODUCTS_PORT');
