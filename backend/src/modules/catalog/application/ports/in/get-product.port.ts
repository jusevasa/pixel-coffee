import { ProductRecord } from '@/modules/catalog/domain/product';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface GetProductPort extends UseCase<string, Result<ProductRecord, AppError>> {}

export const GET_PRODUCT_PORT = Symbol('GET_PRODUCT_PORT');
