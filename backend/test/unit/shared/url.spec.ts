import { stripLeadingSlashes, stripTrailingSlashes } from '@/shared/url';

describe('url helpers', () => {
  it.each([
    ['https://cdn.example.com/media/', 'https://cdn.example.com/media'],
    ['https://cdn.example.com/media///', 'https://cdn.example.com/media'],
    ['https://cdn.example.com/media', 'https://cdn.example.com/media'],
    ['///', ''],
    ['', ''],
  ])('stripTrailingSlashes(%p) is %p', (input, expected) => {
    expect(stripTrailingSlashes(input)).toBe(expected);
  });

  it.each([
    ['/products/a.webp', 'products/a.webp'],
    ['///products/a.webp', 'products/a.webp'],
    ['products/a.webp', 'products/a.webp'],
    ['//', ''],
  ])('stripLeadingSlashes(%p) is %p', (input, expected) => {
    expect(stripLeadingSlashes(input)).toBe(expected);
  });

  it('handles a long run of slashes in linear time', () => {
    const input = `${'/'.repeat(100000)}x`;
    expect(stripTrailingSlashes(input)).toBe(input);
    expect(stripLeadingSlashes(input)).toBe('x');
  });
});
