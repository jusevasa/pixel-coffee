import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

export const FINAL_GATEWAY_STATUSES: readonly TransactionStatus[] = [
  TransactionStatus.Approved,
  TransactionStatus.Declined,
  TransactionStatus.Voided,
  TransactionStatus.Error,
];
