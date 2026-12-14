export type TransactionStatus =
  'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR' | 'EXPIRED';

export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'CANCELLED';

export const FINAL_GATEWAY_STATUSES: readonly TransactionStatus[] = [
  'APPROVED',
  'DECLINED',
  'VOIDED',
  'ERROR',
];

export function sourcesFor(target: TransactionStatus): readonly TransactionStatus[] {
  switch (target) {
    case 'APPROVED':
      return ['PENDING', 'EXPIRED'];
    case 'DECLINED':
    case 'VOIDED':
    case 'ERROR':
    case 'EXPIRED':
      return ['PENDING'];
    case 'PENDING':
      return [];
  }
}
