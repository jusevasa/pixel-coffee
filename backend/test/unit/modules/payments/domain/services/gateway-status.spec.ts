import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { isGatewayStatus } from '@/modules/payments/domain/services/gateway-status';

describe('isGatewayStatus', () => {
  it.each(Object.values(GatewayStatus))('accepts %s', (status) => {
    expect(isGatewayStatus(status)).toBe(true);
  });

  it.each([['WEIRD'], [''], ['approved'], [null], [undefined], [1]])('rejects %p', (value) => {
    expect(isGatewayStatus(value)).toBe(false);
  });
});
