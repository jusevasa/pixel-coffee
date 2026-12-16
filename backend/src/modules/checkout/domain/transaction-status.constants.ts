import { TransactionStatus } from '@/shared/types/transaction-status.types';

export const FINAL_GATEWAY_STATUSES: readonly TransactionStatus[] = [
  'APPROVED',
  'DECLINED',
  'VOIDED',
  'ERROR',
];
