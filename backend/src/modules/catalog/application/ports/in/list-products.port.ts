import { ProductRecord } from '@/modules/catalog/domain/product';
import { ProductFilters } from '@/modules/catalog/domain/product-filters';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface ListProductsPort
  extends UseCase<ProductFilters, Result<ProductRecord[], AppError>> {}

export const LIST_PRODUCTS_PORT = Symbol('LIST_PRODUCTS_PORT');
