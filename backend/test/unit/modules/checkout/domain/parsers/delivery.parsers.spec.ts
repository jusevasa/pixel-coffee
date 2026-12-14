import {
  parseAddressDetail,
  parseAddressLine,
  parseCity,
} from '@/modules/checkout/domain/parsers/delivery.parsers';

describe('delivery parsers', () => {
  it('parseCity returns the fee for BOG and rejects XXX', () => {
    const bog = parseCity('BOG');
    expect(bog.ok && bog.value.deliveryFeeInCents).toBe(800000);
    const mde = parseCity('MDE');
    expect(mde.ok && mde.value.deliveryFeeInCents).toBe(1400000);
    expect(parseCity('XXX')).toEqual({ ok: false, error: 'Ciudad no disponible' });
  });

  it('parseAddressLine enforces 5 to 160 characters', () => {
    expect(parseAddressLine('Cra 7 # 12-34')).toEqual({ ok: true, value: 'Cra 7 # 12-34' });
    expect(parseAddressLine('abcd')).toEqual({ ok: false, error: 'Dirección inválida' });
    expect(parseAddressLine('a'.repeat(161)).ok).toBe(false);
  });

  it('parseAddressDetail turns empty into null and limits length', () => {
    expect(parseAddressDetail(undefined)).toEqual({ ok: true, value: null });
    expect(parseAddressDetail('   ')).toEqual({ ok: true, value: null });
    expect(parseAddressDetail('Apto 301')).toEqual({ ok: true, value: 'Apto 301' });
    expect(parseAddressDetail('a'.repeat(121))).toEqual({
      ok: false,
      error: 'Detalle de dirección inválido',
    });
  });
});
