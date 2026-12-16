import { joinUrl, stripLeadingSlashes, stripTrailingSlashes } from '@/shared/utils/url';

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

  it.each([
    ['/media/', 'products/x.v1.webp', '/media/products/x.v1.webp'],
    ['/media', 'products/x.v1.webp', '/media/products/x.v1.webp'],
    ['/media', '/products/x.v1.webp', '/media/products/x.v1.webp'],
    ['/media/', '/products/x.v1.webp', '/media/products/x.v1.webp'],
  ])('joinUrl(%p, %p) is %p', (base, path, expected) => {
    expect(joinUrl(base, path)).toBe(expected);
  });

  it('handles a long run of slashes in linear time', () => {
    const input = `${'/'.repeat(100000)}x`;
    expect(stripTrailingSlashes(input)).toBe(input);
    expect(stripLeadingSlashes(input)).toBe('x');
  });
});
