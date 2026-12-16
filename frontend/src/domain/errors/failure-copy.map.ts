import type { ErrorCode } from '@/domain/errors/error-code.types';
import type { FailureContext } from '@/domain/errors/failure-context.types';
import { t } from '@/i18n';
import { translated } from '@/i18n/translated';

interface FailureCopy {
  readonly fallback: string;
  readonly byCode: Readonly<Partial<Record<ErrorCode, string>>>;
}

interface GuaranteedCodes<C extends ErrorCode> {
  byCode: Readonly<Record<C, string>>;
}

type GuaranteedCopy = {
  quote: GuaranteedCodes<'OUT_OF_STOCK'>;
  pay: GuaranteedCodes<'OUT_OF_STOCK' | 'VALIDATION_ERROR' | 'IDEMPOTENCY_CONFLICT'>;
};

function failure<C extends ErrorCode = never>(
  fallbackKey: string,
  byCodeKeys: Readonly<Record<C, string>> = {} as Record<C, string>,
): { readonly fallback: string; readonly byCode: Readonly<Record<C, string>> } {
  return {
    get fallback() {
      return t(fallbackKey);
    },
    byCode: translated(byCodeKeys),
  };
}

export const FAILURE_COPY: Readonly<Record<FailureContext, FailureCopy>> &
  Readonly<GuaranteedCopy> = {
  loadCatalog: failure('errors.loadCatalog'),
  loadProduct: failure('errors.loadProduct'),
  searchCatalog: failure('errors.searchCatalog'),
  loadDelivery: failure('errors.loadDelivery'),
  quote: failure('errors.quote', {
    VALIDATION_ERROR: 'errors.invalidData',
    NOT_FOUND: 'errors.notFound',
    OUT_OF_STOCK: 'errors.quoteOutOfStock',
    RATE_LIMITED: 'errors.rateLimited',
  }),
  loadTerms: failure('errors.loadTerms'),
  tokenize: failure('errors.tokenize', {
    TOKENIZATION_REJECTED: 'errors.tokenizationRejected',
  }),
  pay: failure('errors.pay', {
    IDEMPOTENCY_CONFLICT: 'errors.idempotencyConflict',
    OUT_OF_STOCK: 'errors.payOutOfStock',
    VALIDATION_ERROR: 'errors.invalidData',
  }),
  loadOrder: failure('errors.loadOrder'),
};
