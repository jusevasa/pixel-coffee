import { describe, expect, it } from 'vitest';
import { ApiError } from '@/services/api/api.error';
import { NetworkError } from '@/services/api/network.error';
import { errorCodeOf } from '@/services/errors/error-code-of';
import { TokenizationRejectedError } from '@/services/payments/tokenization-rejected.error';
import { TokenizationUnavailableError } from '@/services/payments/tokenization-unavailable.error';

describe('errorCodeOf', () => {
  it('returns the code of a known ApiError', () => {
    expect(errorCodeOf(new ApiError(409, 'OUT_OF_STOCK', 'x'))).toBe('OUT_OF_STOCK');
  });

  it('maps synthetic and unknown ApiError codes to UNKNOWN', () => {
    expect(errorCodeOf(new ApiError(500, 'HTTP_500', 'x'))).toBe('UNKNOWN');
    expect(errorCodeOf(new ApiError(418, 'SOMETHING_NEW', 'x'))).toBe('UNKNOWN');
  });

  it('maps the network and tokenization errors', () => {
    expect(errorCodeOf(new NetworkError())).toBe('NETWORK_ERROR');
    expect(errorCodeOf(new TokenizationRejectedError(422))).toBe('TOKENIZATION_REJECTED');
    expect(errorCodeOf(new TokenizationUnavailableError())).toBe('TOKENIZATION_UNAVAILABLE');
  });

  it('maps anything else to UNKNOWN', () => {
    expect(errorCodeOf(new Error('x'))).toBe('UNKNOWN');
    expect(errorCodeOf('text')).toBe('UNKNOWN');
  });
});
