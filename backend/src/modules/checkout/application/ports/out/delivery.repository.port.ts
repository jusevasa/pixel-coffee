import { NewDelivery } from '@/modules/checkout/domain/records/new-delivery';
import { DeliveryStatus } from '@/modules/checkout/domain/transaction-status';

export interface DeliveryRepository {
  insert(delivery: NewDelivery, now: Date): Promise<void>;
  setStatus(
    transactionId: string,
    status: DeliveryStatus,
    now: Date,
    reason?: string | null,
  ): Promise<void>;
}

export const DELIVERY_REPOSITORY = Symbol('DELIVERY_REPOSITORY');
