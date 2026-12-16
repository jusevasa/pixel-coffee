import { DeliveryStatus } from '@/modules/checkout/domain/enums/delivery-status.enum';
import { NewDelivery } from '@/modules/checkout/domain/interfaces/new-delivery.interface';

export interface DeliveryRecord extends NewDelivery {
  status: DeliveryStatus;
  cancelReason: string | null;
}
