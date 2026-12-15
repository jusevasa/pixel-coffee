import type { Product } from '@/services/types/product';

export interface CartLine {
  product: Product;
  quantity: number;
  subtotalInCents: number;
}
