import type { ErrorCode } from '@/domain/errors/error-code.types';
import type { FailureContext } from '@/domain/errors/failure-context.types';

interface FailureCopy {
  fallback: string;
  byCode: Readonly<Partial<Record<ErrorCode, string>>>;
}

interface GuaranteedCodes<C extends ErrorCode> {
  byCode: Readonly<Record<C, string>>;
}

type GuaranteedCopy = {
  quote: GuaranteedCodes<'OUT_OF_STOCK'>;
  pay: GuaranteedCodes<'OUT_OF_STOCK' | 'VALIDATION_ERROR' | 'IDEMPOTENCY_CONFLICT'>;
};

export const FAILURE_COPY: Readonly<Record<FailureContext, FailureCopy>> &
  Readonly<GuaranteedCopy> = {
  loadCatalog: { fallback: 'No pudimos cargar la colección', byCode: {} },
  loadProduct: { fallback: 'No pudimos cargar la obra', byCode: {} },
  searchCatalog: { fallback: 'No pudimos buscar las obras. Intenta de nuevo.', byCode: {} },
  loadDelivery: { fallback: 'No pudimos cargar las tarifas', byCode: {} },
  quote: {
    fallback: 'No pudimos calcular el total. Intenta de nuevo.',
    byCode: {
      VALIDATION_ERROR: 'Hay datos inválidos',
      NOT_FOUND: 'No encontramos lo que buscas',
      OUT_OF_STOCK: 'No hay suficientes copias disponibles',
      RATE_LIMITED: 'Demasiadas solicitudes, intenta de nuevo más tarde',
    },
  },
  loadTerms: { fallback: 'No pudimos cargar los términos', byCode: {} },
  tokenize: {
    fallback: 'No pudimos conectar con la pasarela de pago. Intenta de nuevo.',
    byCode: {
      TOKENIZATION_REJECTED: 'La pasarela de pago no aceptó la tarjeta. Revisa los datos.',
    },
  },
  pay: {
    fallback:
      'No pudimos completar el pago. Puedes intentarlo de nuevo sin riesgo de un doble cobro.',
    byCode: {
      IDEMPOTENCY_CONFLICT:
        'Ya enviamos un pago con estos datos. Deja los datos como estaban para continuar.',
      OUT_OF_STOCK: 'Se agotaron las copias mientras pagabas. Revisa el stock.',
      VALIDATION_ERROR: 'Hay datos inválidos',
    },
  },
  loadOrder: { fallback: 'No pudimos consultar tu pedido', byCode: {} },
};
