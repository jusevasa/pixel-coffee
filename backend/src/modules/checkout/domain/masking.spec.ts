import { formatReference, maskEmail } from './masking';

describe('masking', () => {
  it('maskEmail keeps the first letter and the domain', () => {
    expect(maskEmail('laura@correo.com')).toBe('l***@correo.com');
    expect(maskEmail('a@b.co')).toBe('a***@b.co');
  });

  it('formatReference pads to six digits', () => {
    expect(formatReference(123)).toBe('PC-000123');
    expect(formatReference(1234567)).toBe('PC-1234567');
  });
});
