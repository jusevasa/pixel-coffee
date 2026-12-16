import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';

export interface GatewayTransaction {
  id: string;
  reference: string;
  status: GatewayStatus;
  statusMessage: string | null;
  amountInCents: number;
  currency: string;
}
