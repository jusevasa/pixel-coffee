import { CityCode } from '@/shared/types/city-code.types';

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
