import { DeliveryStatus } from '@/modules/checkout/domain/enums/delivery-status.enum';
import { NewDelivery } from '@/modules/checkout/domain/interfaces/new-delivery.interface';

export abstract class DeliveryRepository {
  abstract insert(delivery: NewDelivery, now: Date): Promise<void>;
  abstract setStatus(
    transactionId: string,
    status: DeliveryStatus,
    now: Date,
    reason?: string | null,
  ): Promise<void>;
}
