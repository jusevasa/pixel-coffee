export interface SeedProduct {
  slug: string;
  name: string;
  description: string;
  editionSize: number;
  priceInCents: number;
  stock: number;
}

export interface SeedRow extends SeedProduct {
  imagePath: string;
  nextCopyNumber: number;
}

const PRODUCTS: SeedProduct[] = [
  {
    slug: 'tinto-espacial',
    name: 'Tinto espacial',
    description: 'Una taza de tinto que flota entre estrellas y nebulosas de vapor.',
    editionSize: 10,
    priceInCents: 9000000,
    stock: 7,
  },
  {
    slug: 'moka-cohete',
    name: 'Moka cohete',
    description: 'Una cafetera moka que despega con un chorro de espresso encendido.',
    editionSize: 12,
    priceInCents: 8500000,
    stock: 12,
  },
  {
    slug: 'colibri-cafetero',
    name: 'Colibrí cafetero',
    description: 'Un colibrí que liba de una flor de cafeto bajo el sol de la mañana.',
    editionSize: 15,
    priceInCents: 7500000,
    stock: 15,
  },
  {
    slug: 'gato-barista',
    name: 'Gato barista',
    description: 'Un gato con delantal que prepara el flat white perfecto, sin prisa.',
    editionSize: 15,
    priceInCents: 7500000,
    stock: 15,
  },
  {
    slug: 'chiva-cafetera',
    name: 'Chiva cafetera',
    description: 'Una chiva multicolor cargada de costales de café rumbo a la plaza.',
    editionSize: 20,
    priceInCents: 6500000,
    stock: 20,
  },
  {
    slug: 'prensa-submarina',
    name: 'Prensa submarina',
    description: 'Una prensa francesa que sirve café entre peces y burbujas del fondo del mar.',
    editionSize: 20,
    priceInCents: 6500000,
    stock: 20,
  },
  {
    slug: 'grano-dormilon',
    name: 'Grano dormilón',
    description: 'Un grano de café con gorro de dormir que no se despierta ni con espresso.',
    editionSize: 25,
    priceInCents: 5500000,
    stock: 0,
  },
  {
    slug: 'grano-vueltiao',
    name: 'Grano vueltiao',
    description: 'Un grano de café con sombrero vueltiao, listo para la feria del pueblo.',
    editionSize: 25,
    priceInCents: 5500000,
    stock: 2,
  },
];

export const SEED_PRODUCTS: SeedRow[] = PRODUCTS.map((product) => ({
  ...product,
  imagePath: `products/${product.slug}.v1.webp`,
  nextCopyNumber: product.editionSize - product.stock + 1,
}));
