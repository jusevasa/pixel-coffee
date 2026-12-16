import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

export const TRANSITION_SOURCES: Readonly<Record<TransactionStatus, readonly TransactionStatus[]>> =
  {
    PENDING: [],
    APPROVED: [TransactionStatus.Pending, TransactionStatus.Expired],
    DECLINED: [TransactionStatus.Pending],
    VOIDED: [TransactionStatus.Pending],
    ERROR: [TransactionStatus.Pending],
    EXPIRED: [TransactionStatus.Pending],
  };

export function sourcesFor(target: TransactionStatus): readonly TransactionStatus[] {
  return TRANSITION_SOURCES[target];
}
