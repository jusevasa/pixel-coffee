import type { Product } from '@/services/types/product';

export function aProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    slug: 'aurora',
    name: 'Aurora',
    description: 'Una obra',
    imageUrl: '/media/products/aurora.v1.webp',
    priceInCents: 9000000,
    editionSize: 10,
    stock: 5,
    ...overrides,
  };
}
