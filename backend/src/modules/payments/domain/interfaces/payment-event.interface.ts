import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';

export interface PaymentEvent {
  reference: string;
  gatewayTransactionId: string;
  status: GatewayStatus;
  statusMessage: string | null;
}
