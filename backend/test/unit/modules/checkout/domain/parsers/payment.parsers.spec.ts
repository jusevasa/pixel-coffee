import {
  parseCardBrand,
  parseInstallments,
  parseLast4,
} from '@/modules/checkout/domain/parsers/payment.parsers';

describe('payment parsers', () => {
  it.each([0, 37, 1.5])('parseInstallments rejects %s', (raw) => {
    expect(parseInstallments(raw).ok).toBe(false);
  });

  it.each([1, 36])('parseInstallments accepts %s', (raw) => {
    expect(parseInstallments(raw)).toEqual({ ok: true, value: raw });
  });

  it('parseCardBrand accepts known brands and rejects others', () => {
    expect(parseCardBrand('VISA')).toEqual({ ok: true, value: 'VISA' });
    expect(parseCardBrand('MASTERCARD')).toEqual({ ok: true, value: 'MASTERCARD' });
    expect(parseCardBrand('AMEX')).toEqual({ ok: true, value: 'AMEX' });
    expect(parseCardBrand('DINERS').ok).toBe(false);
  });

  it('parseLast4 accepts four digits only', () => {
    expect(parseLast4('4242')).toEqual({ ok: true, value: '4242' });
    expect(parseLast4('424').ok).toBe(false);
    expect(parseLast4('42a2').ok).toBe(false);
  });
});
