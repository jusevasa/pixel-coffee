import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { TransactionStatus } from '@/shared/types/transaction-status.types';

export const GATEWAY_TO_TRANSACTION_STATUS: Readonly<Record<GatewayStatus, TransactionStatus>> = {
  [GatewayStatus.Pending]: 'PENDING',
  [GatewayStatus.Approved]: 'APPROVED',
  [GatewayStatus.Declined]: 'DECLINED',
  [GatewayStatus.Voided]: 'VOIDED',
  [GatewayStatus.Error]: 'ERROR',
};
