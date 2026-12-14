import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';

export const TRANSITION_SOURCES: Readonly<Record<TransactionStatus, readonly TransactionStatus[]>> =
  {
    PENDING: [],
    APPROVED: ['PENDING', 'EXPIRED'],
    DECLINED: ['PENDING'],
    VOIDED: ['PENDING'],
    ERROR: ['PENDING'],
    EXPIRED: ['PENDING'],
  };

export function sourcesFor(target: TransactionStatus): readonly TransactionStatus[] {
  return TRANSITION_SOURCES[target];
}
