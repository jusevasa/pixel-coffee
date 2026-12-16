import { DeliveryStatus } from '@/modules/checkout/domain/enums/delivery-status.enum';
import { NewDelivery } from '@/modules/checkout/domain/interfaces/new-delivery.interface';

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
