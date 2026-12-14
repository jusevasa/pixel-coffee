import { DeliveryStatus } from '@/modules/checkout/domain/delivery-status.types';
import { NewDelivery } from '@/modules/checkout/domain/records/new-delivery';

export interface DeliveryRecord extends NewDelivery {
  status: DeliveryStatus;
  cancelReason: string | null;
}
