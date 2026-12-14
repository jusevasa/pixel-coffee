import { GatewayStatus } from '@/modules/payments/domain/gateway-status.types';

export interface GatewayTransaction {
  id: string;
  reference: string;
  status: GatewayStatus;
  statusMessage: string | null;
}
