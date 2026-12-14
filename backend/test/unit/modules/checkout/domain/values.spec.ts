import {
  parseAddressDetail,
  parseAddressLine,
  parseCardBrand,
  parseCity,
  parseColombianPhone,
  parseEmail,
  parseFullName,
  parseInstallments,
  parseLast4,
  parseQuantity,
} from '@/modules/checkout/domain/values';

describe('values', () => {
  it('parseEmail trims and lowercases', () => {
    expect(parseEmail('  Laura@Correo.COM ')).toEqual({ ok: true, value: 'laura@correo.com' });
  });

  it('parseEmail rejects missing domain', () => {
    expect(parseEmail('laura@')).toEqual({ ok: false, error: 'Correo inválido' });
  });

  it.each([
    ['300 123 4567', '3001234567'],
    ['+57 300-123-4567', '3001234567'],
    ['573001234567', '3001234567'],
  ])('parseColombianPhone normalizes %s', (raw, expected) => {
    expect(parseColombianPhone(raw)).toEqual({ ok: true, value: expected });
  });

  it.each(['2001234567', '30012345', '30012345678'])('parseColombianPhone rejects %s', (raw) => {
    expect(parseColombianPhone(raw)).toEqual({ ok: false, error: 'Celular inválido' });
  });

  it.each([0, 6, 1.5])('parseQuantity rejects %s', (raw) => {
    expect(parseQuantity(raw).ok).toBe(false);
  });

  it.each([1, 5])('parseQuantity accepts %s', (raw) => {
    expect(parseQuantity(raw)).toEqual({ ok: true, value: raw });
  });

  it('parseCity returns the fee for BOG and rejects XXX', () => {
    const bog = parseCity('BOG');
    expect(bog.ok && bog.value.deliveryFeeInCents).toBe(800000);
    const mde = parseCity('MDE');
    expect(mde.ok && mde.value.deliveryFeeInCents).toBe(1400000);
    expect(parseCity('XXX')).toEqual({ ok: false, error: 'Ciudad no disponible' });
  });

  it.each([0, 37, 1.5])('parseInstallments rejects %s', (raw) => {
    expect(parseInstallments(raw).ok).toBe(false);
  });

  it.each([1, 36])('parseInstallments accepts %s', (raw) => {
    expect(parseInstallments(raw)).toEqual({ ok: true, value: raw });
  });

  it('parseCardBrand accepts known brands and rejects others', () => {
    expect(parseCardBrand('VISA')).toEqual({ ok: true, value: 'VISA' });
    expect(parseCardBrand('MASTERCARD')).toEqual({ ok: true, value: 'MASTERCARD' });
    expect(parseCardBrand('AMEX').ok).toBe(false);
  });

  it('parseLast4 accepts four digits only', () => {
    expect(parseLast4('4242')).toEqual({ ok: true, value: '4242' });
    expect(parseLast4('424').ok).toBe(false);
    expect(parseLast4('42a2').ok).toBe(false);
  });

  it('parseFullName accepts accents and rejects digits or short names', () => {
    expect(parseFullName("  María Peña-O'Neil Jr. ")).toEqual({
      ok: true,
      value: "María Peña-O'Neil Jr.",
    });
    expect(parseFullName('Al')).toEqual({ ok: false, error: 'Nombre inválido' });
    expect(parseFullName('Laura 123').ok).toBe(false);
    expect(parseFullName('a'.repeat(121)).ok).toBe(false);
  });

  it('parseFullName accepts the typographic apostrophe', () => {
    expect(parseFullName('O\u2019Neil')).toEqual({ ok: true, value: 'O\u2019Neil' });
  });

  it('parseFullName returns decomposed input as NFC', () => {
    const decomposed = 'Jose\u0301 Pe\u0301rez';
    expect(decomposed).not.toBe('José Pérez');
    expect(parseFullName(decomposed)).toEqual({ ok: true, value: 'José Pérez' });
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
