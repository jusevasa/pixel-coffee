import type { API_ERROR_CODES } from '@/domain/errors/error-code.constants';

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export type ErrorCode =
  ApiErrorCode | 'NETWORK_ERROR' | 'TOKENIZATION_REJECTED' | 'TOKENIZATION_UNAVAILABLE' | 'UNKNOWN';
