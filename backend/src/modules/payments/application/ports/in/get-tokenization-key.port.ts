import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface GetTokenizationKeyPort extends UseCase<void, Result<string, AppError>> {}

export const GET_TOKENIZATION_KEY_PORT = Symbol('GET_TOKENIZATION_KEY_PORT');
