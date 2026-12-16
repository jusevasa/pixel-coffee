import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

export const TRANSITION_SOURCES: Readonly<Record<TransactionStatus, readonly TransactionStatus[]>> =
  {
    [TransactionStatus.Pending]: [],
    [TransactionStatus.Approved]: [TransactionStatus.Pending, TransactionStatus.Expired],
    [TransactionStatus.Declined]: [TransactionStatus.Pending],
    [TransactionStatus.Voided]: [TransactionStatus.Pending],
    [TransactionStatus.Error]: [TransactionStatus.Pending],
    [TransactionStatus.Expired]: [TransactionStatus.Pending],
  };

export function sourcesFor(target: TransactionStatus): readonly TransactionStatus[] {
  return TRANSITION_SOURCES[target];
}
