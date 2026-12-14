import { GatewayTransaction } from '@/modules/payments/domain/gateway-transaction';

export type Outcome =
  { kind: 'gateway'; result: GatewayTransaction } | { kind: 'rejected' } | { kind: 'expire' };
