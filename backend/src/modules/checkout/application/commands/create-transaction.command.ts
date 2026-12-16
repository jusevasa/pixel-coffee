import { OrderItem } from '@/modules/checkout/domain/interfaces/order-item.interface';

export interface CreateTransactionPayload {
  items: OrderItem[];
  customer: { email: string; fullName: string; phone: string };
  delivery: { cityCode: string; addressLine: string; addressDetail?: string };
  payment: {
    cardToken: string;
    installments: number;
    brand: string;
    last4: string;
    acceptanceToken: string;
    personalAuthToken: string;
  };
}

export interface CreateTransactionCommand extends CreateTransactionPayload {
  idempotencyKey: string;
}
