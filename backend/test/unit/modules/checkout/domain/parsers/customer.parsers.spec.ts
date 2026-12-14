import {
  parseColombianPhone,
  parseEmail,
  parseFullName,
} from '@/modules/checkout/domain/parsers/customer.parsers';

describe('customer parsers', () => {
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
});
