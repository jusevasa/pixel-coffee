import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';

const KNOWN_STATUSES: readonly unknown[] = Object.values(GatewayStatus);

export function isGatewayStatus(value: unknown): value is GatewayStatus {
  return KNOWN_STATUSES.includes(value);
}
