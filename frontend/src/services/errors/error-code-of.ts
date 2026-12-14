import { API_ERROR_CODES } from '@/domain/errors/error-code.constants';
import type { ApiErrorCode, ErrorCode } from '@/domain/errors/error-code.types';
import { ApiError } from '@/services/api/api.error';
import { NetworkError } from '@/services/api/network.error';
import { TokenizationRejectedError } from '@/services/payments/tokenization-rejected.error';
import { TokenizationUnavailableError } from '@/services/payments/tokenization-unavailable.error';

const CLASS_CODES: readonly (readonly [new (...args: never[]) => Error, ErrorCode])[] = [
  [NetworkError, 'NETWORK_ERROR'],
  [TokenizationRejectedError, 'TOKENIZATION_REJECTED'],
  [TokenizationUnavailableError, 'TOKENIZATION_UNAVAILABLE'],
];

function isApiErrorCode(code: string): code is ApiErrorCode {
  return (API_ERROR_CODES as readonly string[]).includes(code);
}

export function errorCodeOf(error: unknown): ErrorCode {
  if (error instanceof ApiError) return isApiErrorCode(error.code) ? error.code : 'UNKNOWN';
  const match = CLASS_CODES.find(([errorClass]) => error instanceof errorClass);
  return match ? match[1] : 'UNKNOWN';
}
