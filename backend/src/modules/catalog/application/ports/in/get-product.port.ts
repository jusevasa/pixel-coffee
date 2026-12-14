import { ProductRecord } from '@/modules/catalog/domain/product';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface GetProductPort extends UseCase<string, Result<ProductRecord, AppError>> {}

export const GET_PRODUCT_PORT = Symbol('GET_PRODUCT_PORT');
