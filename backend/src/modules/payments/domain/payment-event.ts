import { GatewayStatus } from '@/modules/payments/domain/gateway-status.types';

export interface PaymentEvent {
  reference: string;
  wompiTransactionId: string;
  status: GatewayStatus;
  statusMessage: string | null;
}
