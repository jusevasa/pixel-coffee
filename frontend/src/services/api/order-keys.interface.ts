export interface OrderKeys {
  find(orderId: string): string | null;
  remember(orderId: string, key: string): void;
}
