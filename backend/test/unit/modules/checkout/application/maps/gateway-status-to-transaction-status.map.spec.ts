import { GATEWAY_TO_TRANSACTION_STATUS } from '@/modules/checkout/application/maps/gateway-status-to-transaction-status.map';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';

describe('GATEWAY_TO_TRANSACTION_STATUS', () => {
  it('maps every gateway status to the transaction status with the same text', () => {
    for (const status of Object.values(GatewayStatus)) {
      expect(GATEWAY_TO_TRANSACTION_STATUS[status]).toBe(status);
    }
  });
});
