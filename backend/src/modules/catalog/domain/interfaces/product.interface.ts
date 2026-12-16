export interface ProductRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  imagePath: string;
  priceInCents: number;
  editionSize: number;
  stock: number;
  nextCopyNumber: number;
}
