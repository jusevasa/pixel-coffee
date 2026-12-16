import { describe, expect, it } from 'vitest';
import { cardSummary, deliverySummary } from '@/domain/checkout/step-summary';

describe('deliverySummary', () => {
  it('joins the address, the detail and the city', () => {
    expect(
      deliverySummary({ addressLine: 'Calle 1 # 2-3', addressDetail: 'Apto 5' }, 'Bogotá'),
    ).toBe('Calle 1 # 2-3, Apto 5, Bogotá');
  });

  it('leaves out an empty detail and a missing city', () => {
    expect(deliverySummary({ addressLine: 'Calle 1 # 2-3', addressDetail: '  ' }, 'Bogotá')).toBe(
      'Calle 1 # 2-3, Bogotá',
    );
    expect(deliverySummary({ addressLine: 'Calle 1', addressDetail: '' }, '')).toBe('Calle 1');
  });
});

describe('cardSummary', () => {
  it('shows brand, last four and the installments', () => {
    expect(cardSummary({ brand: 'VISA', last4: '4242', installments: 1 })).toBe(
      'VISA •••• 4242 · 1 cuota',
    );
    expect(cardSummary({ brand: 'MASTERCARD', last4: '4444', installments: 3 })).toBe(
      'Mastercard •••• 4444 · 3 cuotas',
    );
    expect(cardSummary({ brand: 'AMEX', last4: '0005', installments: 1 })).toBe(
      'American Express •••• 0005 · 1 cuota',
    );
  });
});
