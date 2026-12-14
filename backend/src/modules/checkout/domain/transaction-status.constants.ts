import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';

export const FINAL_GATEWAY_STATUSES: readonly TransactionStatus[] = [
  'APPROVED',
  'DECLINED',
  'VOIDED',
  'ERROR',
];
