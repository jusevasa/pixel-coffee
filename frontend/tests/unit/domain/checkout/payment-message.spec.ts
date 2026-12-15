import { describe, expect, it } from 'vitest';
import { paymentMessage } from '@/domain/checkout/payment-message';

describe('paymentMessage', () => {
  it('prefers the payment error over the quote error', () => {
    expect(paymentMessage('Falló el pago', 'Falló el total')).toBe('Falló el pago');
  });

  it('falls back to the quote error', () => {
    expect(paymentMessage(null, 'Falló el total')).toBe('Falló el total');
    expect(paymentMessage(null, null)).toBeNull();
  });

  it('never repeats a failed terms load', () => {
    expect(paymentMessage('No pudimos cargar los términos', null)).toBeNull();
    expect(paymentMessage('No pudimos cargar los términos', 'Falló el total')).toBe(
      'Falló el total',
    );
  });
});
