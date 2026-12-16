import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

export const GATEWAY_TO_TRANSACTION_STATUS: Readonly<Record<GatewayStatus, TransactionStatus>> = {
  [GatewayStatus.Pending]: TransactionStatus.Pending,
  [GatewayStatus.Approved]: TransactionStatus.Approved,
  [GatewayStatus.Declined]: TransactionStatus.Declined,
  [GatewayStatus.Voided]: TransactionStatus.Voided,
  [GatewayStatus.Error]: TransactionStatus.Error,
};
