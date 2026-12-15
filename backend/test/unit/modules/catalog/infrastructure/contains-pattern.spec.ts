import { containsPattern } from '@/modules/catalog/infrastructure/contains-pattern';

describe('containsPattern', () => {
  it('wraps plain text in percent signs', () => {
    expect(containsPattern('tinto')).toBe('%tinto%');
  });

  it('escapes backslash, percent and underscore', () => {
    expect(containsPattern('100%_a\\b')).toBe('%100\\%\\_a\\\\b%');
  });
});
