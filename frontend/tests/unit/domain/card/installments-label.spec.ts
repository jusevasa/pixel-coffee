import { describe, expect, it } from 'vitest';
import { installmentsLabel } from '@/domain/card/installments-label';

describe('installmentsLabel', () => {
  it('uses the singular for one installment', () => {
    expect(installmentsLabel(1)).toBe('1 cuota');
  });

  it('uses the plural for two installments', () => {
    expect(installmentsLabel(2)).toBe('2 cuotas');
  });

  it('uses the plural for the longest plan', () => {
    expect(installmentsLabel(36)).toBe('36 cuotas');
  });
});
