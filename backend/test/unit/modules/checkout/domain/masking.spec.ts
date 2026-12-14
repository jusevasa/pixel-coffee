import { formatReference, maskEmail, referenceSuffix } from '@/modules/checkout/domain/masking';

describe('masking', () => {
  it('maskEmail keeps the first letter and the domain', () => {
    expect(maskEmail('laura@correo.com')).toBe('l***@correo.com');
    expect(maskEmail('a@b.co')).toBe('a***@b.co');
  });

  it('formatReference pads the sequence to six digits and appends the suffix', () => {
    expect(formatReference(1, '3F9A1C')).toBe('PC-000001-3F9A1C');
    expect(formatReference(42, '00ABCD')).toBe('PC-000042-00ABCD');
    expect(formatReference(123, 'FFFFFF')).toBe('PC-000123-FFFFFF');
    expect(formatReference(1234567, '3F9A1C')).toBe('PC-1234567-3F9A1C');
  });

  it('referenceSuffix takes the last six hex characters of the uuid in uppercase', () => {
    expect(referenceSuffix('00000000-0000-4000-8000-000000000001')).toBe('000001');
    expect(referenceSuffix('123e4567-e89b-42d3-a456-426614174abc')).toBe('174ABC');
  });

  it('referenceSuffix is always exactly six uppercase hex characters', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(referenceSuffix(crypto.randomUUID())).toMatch(/^[0-9A-F]{6}$/);
    }
  });
});
