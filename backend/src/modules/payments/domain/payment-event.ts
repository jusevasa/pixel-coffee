import { GatewayStatus } from '@/modules/payments/domain/gateway-status.types';

export interface PaymentEvent {
  reference: string;
  gatewayTransactionId: string;
  status: GatewayStatus;
  statusMessage: string | null;
}
