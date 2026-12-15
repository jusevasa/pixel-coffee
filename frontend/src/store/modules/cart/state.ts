export interface CartItem {
  productId: string;
  quantity: number;
}

export interface CartState {
  items: CartItem[];
  changedAt: string | null;
}

export function initialCartState(): CartState {
  return { items: [], changedAt: null };
}
