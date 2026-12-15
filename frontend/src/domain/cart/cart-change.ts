export interface CartChange {
  name: string;
  kind: 'removed' | 'reduced';
  quantity: number;
}
