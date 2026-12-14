import { describe, expect, it } from 'vitest';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { ApiError } from '@/services/api/api.error';
import { NetworkError } from '@/services/api/network.error';
import { describeFailure } from '@/services/errors/describe-failure';
import { TokenizationRejectedError } from '@/services/payments/tokenization-rejected.error';

describe('describeFailure', () => {
  it('returns the dictionary text instead of the backend message', () => {
    const error = new ApiError(429, 'RATE_LIMITED', 'texto del backend');
    expect(describeFailure('quote', error)).toBe(FAILURE_COPY.quote.byCode.RATE_LIMITED);
  });

  it('returns the fallback when the code has no text', () => {
    const error = new ApiError(500, 'INTERNAL_ERROR', 'Ocurrió un error inesperado');
    expect(describeFailure('quote', error)).toBe(FAILURE_COPY.quote.fallback);
  });

  it('returns the fallback for an unknown code', () => {
    expect(describeFailure('quote', new ApiError(418, 'SOMETHING_NEW', 'x'))).toBe(
      FAILURE_COPY.quote.fallback,
    );
  });

  it('returns the fallback for a network error', () => {
    expect(describeFailure('quote', new NetworkError())).toBe(FAILURE_COPY.quote.fallback);
  });

  it('returns the rejected text for a rejected tokenization', () => {
    expect(describeFailure('tokenize', new TokenizationRejectedError(422))).toBe(
      FAILURE_COPY.tokenize.byCode.TOKENIZATION_REJECTED,
    );
  });
});
