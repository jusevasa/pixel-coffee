import { maskEmail } from '@/modules/checkout/domain/services/masking';

describe('masking', () => {
  it('maskEmail keeps the first letter and the domain', () => {
    expect(maskEmail('laura@correo.com')).toBe('l***@correo.com');
    expect(maskEmail('a@b.co')).toBe('a***@b.co');
  });
});
