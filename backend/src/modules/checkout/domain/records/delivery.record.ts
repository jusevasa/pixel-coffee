import { NewDelivery } from '@/modules/checkout/domain/records/new-delivery';
import { DeliveryStatus } from '@/modules/checkout/domain/transaction-status';

export interface DeliveryRecord extends NewDelivery {
  status: DeliveryStatus;
  cancelReason: string | null;
}
