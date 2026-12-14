import { CityCode } from '@/modules/checkout/domain/values';

export interface NewDelivery {
  id: string;
  transactionId: string;
  recipientName: string;
  phone: string;
  cityCode: CityCode;
  addressLine: string;
  addressDetail: string | null;
  feeInCents: number;
}
