import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { lookupGatewayTransaction } from '@/modules/checkout/application/services/gateway-lookup';
import { ok } from '@/shared/result';

describe('lookupGatewayTransaction', () => {
  it('finds by gateway id when the transaction already has one', async () => {
    const gateway = new FakePaymentGateway();
    const byId = jest.spyOn(gateway, 'findById');
    const byReference = jest.spyOn(gateway, 'findByReference');
    await lookupGatewayTransaction(gateway, { reference: 'PC-1', wompiTransactionId: 'wompi-1' });
    expect(byId).toHaveBeenCalledWith('wompi-1');
    expect(byReference).not.toHaveBeenCalled();
  });

  it('finds by reference when the transaction has no gateway id yet', async () => {
    const gateway = new FakePaymentGateway();
    const byId = jest.spyOn(gateway, 'findById');
    const byReference = jest.spyOn(gateway, 'findByReference').mockResolvedValue(ok(null));
    const result = await lookupGatewayTransaction(gateway, {
      reference: 'PC-1',
      wompiTransactionId: null,
    });
    expect(byReference).toHaveBeenCalledWith('PC-1');
    expect(byId).not.toHaveBeenCalled();
    expect(result).toEqual(ok(null));
  });
});
