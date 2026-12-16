import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';

export type Outcome =
  { kind: 'gateway'; result: GatewayTransaction } | { kind: 'rejected' } | { kind: 'expire' };
