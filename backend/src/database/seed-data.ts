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
  {
    slug: 'caturra-chiquito',
    name: 'Caturra chiquito',
    description:
      'Un cafeto Caturra bajito y frondoso que presume sus cerezas desde su matera sonriente.',
    editionSize: 20,
    priceInCents: 6500000,
    stock: 20,
  },
  {
    slug: 'castillo-cafetero',
    name: 'Castillo cafetero',
    description:
      'Un castillo de piedra por cuyas torres trepa el cafeto, cargado de cerezas rojas.',
    editionSize: 12,
    priceInCents: 8000000,
    stock: 12,
  },
  {
    slug: 'geisha-de-gala',
    name: 'Geisha de gala',
    description:
      'Una rama de Geisha florecida que luce su medalla de oro como recién salida del concurso de taza.',
    editionSize: 10,
    priceInCents: 8500000,
    stock: 10,
  },
  {
    slug: 'borbon-rosado',
    name: 'Borbón rosado',
    description:
      'Tres cerezas de Borbón rosado colgadas de su rama, coquetas y con moño para ir de fiesta.',
    editionSize: 15,
    priceInCents: 7500000,
    stock: 15,
  },
  {
    slug: 'abuelo-tipica',
    name: 'Abuelo Típica',
    description: 'Una cereza Típica de gafas, bigote blanco y bastón, la más veterana del cafetal.',
    editionSize: 15,
    priceInCents: 7500000,
    stock: 15,
  },
  {
    slug: 'tabi-gigante',
    name: 'Tabi gigante',
    description: 'Un cafeto Tabi tan alto que sus ramas de arriba ya se pierden entre las nubes.',
    editionSize: 20,
    priceInCents: 6500000,
    stock: 20,
  },
  {
    slug: 'cafeto-colombia',
    name: 'Cafeto Colombia',
    description:
      'Un cafeto variedad Colombia que ondea la tricolor con las ramas cargadas de cerezas.',
    editionSize: 20,
    priceInCents: 6500000,
    stock: 20,
  },
  {
    slug: 'v60-lluvioso',
    name: 'V60 lluvioso',
    description: 'Un V60 sobre su taza, regado por una nubecita que llueve agua a punto.',
    editionSize: 20,
    priceInCents: 6500000,
    stock: 20,
  },
  {
    slug: 'chemex-de-corbatin',
    name: 'Chemex de corbatín',
    description: 'Una Chemex elegante, de cuello de madera y corbatín, lista para la cena.',
    editionSize: 15,
    priceInCents: 7500000,
    stock: 15,
  },
  {
    slug: 'aeropress-forzuda',
    name: 'AeroPress forzuda',
    description: 'Una AeroPress que saca músculo para exprimir hasta la última gota.',
    editionSize: 15,
    priceInCents: 7500000,
    stock: 15,
  },
  {
    slug: 'sifon-alquimista',
    name: 'Sifón alquimista',
    description: 'Un sifón burbujeante sobre su llama que prepara café como si fuera una poción.',
    editionSize: 12,
    priceInCents: 8500000,
    stock: 12,
  },
  {
    slug: 'cold-brew-polar',
    name: 'Cold brew polar',
    description:
      'Un frasco de cold brew con gorro de lana, cubos de hielo y copos de nieve alrededor.',
    editionSize: 15,
    priceInCents: 7500000,
    stock: 15,
  },
  {
    slug: 'greca-locomotora',
    name: 'Greca locomotora',
    description:
      'Una greca de cantina convertida en locomotora que pita vapor por toda la estación.',
    editionSize: 12,
    priceInCents: 8000000,
    stock: 12,
  },
  {
    slug: 'olla-de-tinto',
    name: 'Olla de tinto',
    description: 'Una olla de tinto sobre el fogón de leña, con su colador de tela bien cargado.',
    editionSize: 20,
    priceInCents: 6500000,
    stock: 20,
  },
  {
    slug: 'grano-biche',
    name: 'Grano biche',
    description: 'Un grano de café verde, todavía biche, al que le acaba de brotar una hojita.',
    editionSize: 25,
    priceInCents: 5500000,
    stock: 25,
  },
  {
    slug: 'grano-canela',
    name: 'Grano canela',
    description: 'Un grano de tueste canela, el más clarito, abrazado a su astilla de canela.',
    editionSize: 25,
    priceInCents: 5500000,
    stock: 25,
  },
  {
    slug: 'grano-asoleado',
    name: 'Grano asoleado',
    description: 'Un grano de tueste claro con gafas de sol, apenas bronceadito en la playa.',
    editionSize: 25,
    priceInCents: 5500000,
    stock: 25,
  },
  {
    slug: 'grano-equilibrista',
    name: 'Grano equilibrista',
    description:
      'Un grano de tueste medio que cruza la cuerda floja con su vara, justo en su punto.',
    editionSize: 25,
    priceInCents: 5500000,
    stock: 25,
  },
  {
    slug: 'grano-buho',
    name: 'Grano búho',
    description: 'Un grano de tueste oscuro con ojos de búho que se queda despierto toda la noche.',
    editionSize: 20,
    priceInCents: 6500000,
    stock: 20,
  },
  {
    slug: 'grano-frances',
    name: 'Grano francés',
    description:
      'Un grano de tueste francés, brillante de aceite, con boina y baguette bajo el brazo.',
    editionSize: 15,
    priceInCents: 7500000,
    stock: 15,
  },
];

export const SEED_PRODUCTS: SeedRow[] = PRODUCTS.map((product) => ({
  ...product,
  imagePath: `products/${product.slug}.v1.webp`,
  nextCopyNumber: product.editionSize - product.stock + 1,
}));
