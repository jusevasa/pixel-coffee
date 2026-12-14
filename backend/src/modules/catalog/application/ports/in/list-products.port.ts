import { ProductRecord } from '@/modules/catalog/domain/product';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface ListProductsPort extends UseCase<void, Result<ProductRecord[], AppError>> {}

export const LIST_PRODUCTS_PORT = Symbol('LIST_PRODUCTS_PORT');
