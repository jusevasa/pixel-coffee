import { describe, expect, it } from 'vitest';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';

describe('FAILURE_COPY', () => {
  it('gives every context a non-empty fallback', () => {
    for (const copy of Object.values(FAILURE_COPY)) expect(copy.fallback.length).toBeGreaterThan(0);
  });

  it('keeps the fallbacks of the loading contexts', () => {
    expect(FAILURE_COPY.loadCatalog.fallback).toBe('No pudimos cargar la colección');
    expect(FAILURE_COPY.loadProduct.fallback).toBe('No pudimos cargar la obra');
    expect(FAILURE_COPY.loadDelivery.fallback).toBe('No pudimos cargar las tarifas');
    expect(FAILURE_COPY.loadTerms.fallback).toBe('No pudimos cargar los términos');
    expect(FAILURE_COPY.loadOrder.fallback).toBe('No pudimos consultar tu pedido');
  });

  it('keeps the quote texts', () => {
    const { fallback, byCode } = FAILURE_COPY.quote;
    expect(fallback).toBe('No pudimos calcular el total. Intenta de nuevo.');
    expect(byCode.VALIDATION_ERROR).toBe('Hay datos inválidos');
    expect(byCode.NOT_FOUND).toBe('No encontramos lo que buscas');
    expect(byCode.OUT_OF_STOCK).toBe('No hay suficientes copias disponibles');
    expect(byCode.RATE_LIMITED).toBe('Demasiadas solicitudes, intenta de nuevo más tarde');
  });

  it('keeps the tokenize texts', () => {
    const { fallback, byCode } = FAILURE_COPY.tokenize;
    expect(fallback).toBe('No pudimos conectar con la pasarela de pago. Intenta de nuevo.');
    expect(byCode.TOKENIZATION_REJECTED).toBe(
      'La pasarela de pago no aceptó la tarjeta. Revisa los datos.',
    );
  });

  it('keeps the pay texts', () => {
    const { fallback, byCode } = FAILURE_COPY.pay;
    expect(fallback).toBe(
      'No pudimos completar el pago. Puedes intentarlo de nuevo sin riesgo de un doble cobro.',
    );
    expect(byCode.IDEMPOTENCY_CONFLICT).toBe(
      'Ya enviamos un pago con estos datos. Deja los datos como estaban para continuar.',
    );
    expect(byCode.OUT_OF_STOCK).toBe('Se agotaron las copias mientras pagabas. Revisa el stock.');
    expect(byCode.VALIDATION_ERROR).toBe('Hay datos inválidos');
  });
});
